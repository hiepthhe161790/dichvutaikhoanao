import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import { logAdminAction } from '@/lib/admin-logger';
import { encrypt, decrypt } from '@/lib/encryption';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { hasApiAccess, Role } from '@/lib/config/permissions';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

function verifyAccountsAccess(request: NextRequest) {
  const token = getTokenFromCookies(request);
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  if (!hasApiAccess(decoded.role as Role, '/api/admin/accounts')) {
    return NextResponse.json(
      { success: false, error: 'Forbidden' },
      { status: 403 }
    );
  }

  return null;
}

// POST /api/admin/accounts/upload - Upload tài khoản từ file text
export async function POST(request: NextRequest) {
  try {
    const authError = verifyAccountsAccess(request);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { productId, accountData, separator = '|' } = body;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId) || typeof accountData !== 'string' || !accountData.trim()) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid productId or accountData' },
        { status: 400 }
      );
    }

    const product = await Product.findById(productId);
    if (!product) {
      return NextResponse.json(
        { success: false, error: 'Product not found' },
        { status: 404 }
      );
    }

    const formatToUse = product.importFormat || 'username|password|phone|email|emailPassword';
    const accounts = parseAccountData(accountData, typeof separator === 'string' && separator ? separator : '|', formatToUse);

    if (accounts.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid accounts to upload' },
        { status: 400 }
      );
    }

    const accountsToInsert = accounts.map((acc) => ({
      ...acc,
      password: encrypt(acc.password),
      emailPassword: acc.emailPassword ? encrypt(acc.emailPassword) : undefined,
      raw: acc.raw ? encrypt(acc.raw) : undefined,
      productId,
      accountType: product.platform,
      status: 'available',
    }));

    // Insert vào database và xử lý chính xác số lượng thành công khi gặp lỗi trùng lặp (MongoDB driver v6 / Mongoose 8)
    let uploadedCount = 0;
    try {
      const inserted = await Account.insertMany(accountsToInsert, { ordered: false });
      uploadedCount = inserted.length;
    } catch (err: any) {
      const isDuplicateBulkError =
        err?.code === 11000 ||
        (Array.isArray(err?.writeErrors) && err.writeErrors.every((we: any) => we?.code === 11000));

      if (isDuplicateBulkError) {
        if (Array.isArray(err?.insertedDocs)) {
          uploadedCount = err.insertedDocs.length;
        } else if (typeof err?.result?.insertedCount === 'number') {
          uploadedCount = err.result.insertedCount;
        } else if (typeof err?.result?.nInserted === 'number') {
          uploadedCount = err.result.nInserted;
        } else if (Array.isArray(err?.writeErrors)) {
          uploadedCount = Math.max(0, accountsToInsert.length - err.writeErrors.length);
        } else {
          uploadedCount = 0;
        }
      } else {
        throw err;
      }
    }

    const syncResult = await syncProductStockAndStatus(product._id);
    const availableCount = syncResult?.availableCount ?? 0;

    const duplicateCount = Math.max(0, accounts.length - uploadedCount);

    await logAdminAction(request, {
      action: 'create',
      resource: 'account',
      description: `Đã nạp thành công ${uploadedCount} tài khoản (trùng lặp/lỗi: ${duplicateCount}) cho sản phẩm [${product.title}].`,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Uploaded ${uploadedCount} accounts successfully`,
        data: {
          uploaded: uploadedCount,
          duplicates: duplicateCount,
          totalAvailable: availableCount,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to upload accounts' },
      { status: 500 }
    );
  }
}

function parseAccountData(
  data: string,
  separator: string = '|',
  format?: string
): any[] {
  const lines = data.split(/\r?\n/).filter((line) => line.trim());
  const accounts: any[] = [];

  const formatStr = format || 'username|password|phone|email|emailPassword';
  const keys = formatStr.split('|').map((k) => k.trim());

  for (const line of lines) {
    const trimmedLine = line.trim();
    const parts = trimmedLine.split(separator).map((p) => p.trim());

    if (parts.length === 0 || !parts[0]) continue;

    const account: any = {
      additionalInfo: {},
      raw: trimmedLine,
    };

    keys.forEach((key, index) => {
      const val = parts[index] || '';
      if (!val) return;

      if (key === 'username') {
        account.username = val;
      } else if (key === 'password') {
        account.password = val;
      } else if (key === 'phone') {
        account.phone = val;
      } else if (key === 'email') {
        account.email = val;
      } else if (key === 'emailPassword') {
        account.emailPassword = val;
      } else if (key === 'recoveryEmail') {
        account.recoveryEmail = val;
      } else if (key === 'recoveryPhone') {
        account.recoveryPhone = val;
      } else if (key === 'cookie') {
        account.additionalInfo.extra1 = val;
      } else if (key === 'extra1') {
        account.additionalInfo.extra2 = val;
      } else if (key === 'extra2') {
        account.additionalInfo.extra_data = val;
      } else {
        account.additionalInfo[key] = val;
      }
    });

    if ((account.username || account.email) && account.password) {
      if (!account.username && account.email) {
        account.username = account.email;
      }
      accounts.push(account);
    }
  }

  return accounts;
}

// GET /api/admin/accounts/upload?productId=xxx&page=1&limit=50
export async function GET(request: NextRequest) {
  try {
    const authError = verifyAccountsAccess(request);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '50', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 50;
    const status = searchParams.get('status') || 'available';

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return NextResponse.json(
        { success: false, error: 'Missing or invalid productId' },
        { status: 400 }
      );
    }

    const [total, accounts] = await Promise.all([
      Account.countDocuments({ productId, status }),
      Account.find({ productId, status })
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const decryptedAccounts = accounts.map((acc: any) => ({
      ...acc,
      password: acc.password ? decrypt(acc.password) : '',
      emailPassword: acc.emailPassword ? decrypt(acc.emailPassword) : undefined,
      raw: acc.raw ? decrypt(acc.raw) : undefined,
    }));

    return NextResponse.json({
      success: true,
      data: decryptedAccounts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get accounts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get accounts' },
      { status: 500 }
    );
  }
}
