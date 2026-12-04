import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Settings from '@/lib/models/Settings';
import { getTokenFromCookies, isValidEmail } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { sanitizePlainText } from '@/lib/utils/html';
import { logAction } from '@/lib/utils/logger';
import { getClientIP } from '@/lib/rate-limiter';

function verifyAdminAccess(request: NextRequest) {
  const headerRole = request.headers.get('x-user-role');
  const headerUserId = request.headers.get('x-user-id');

  if (headerUserId && headerRole) {
    if (headerRole !== 'admin') {
      return {
        error: NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 }),
      };
    }
    return { adminId: headerUserId };
  }

  const token = getTokenFromCookies(request);
  if (!token) {
    return {
      error: NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const decoded = verifyToken(token);
  if (!decoded || decoded.role !== 'admin') {
    return {
      error: NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 }),
    };
  }

  return { adminId: decoded.userId };
}

// GET /api/admin/settings - Lấy settings hiện tại
export async function GET(request: NextRequest) {
  try {
    const auth = verifyAdminAccess(request);
    if (auth.error) return auth.error;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings();
      await settings.save();
    }

    return NextResponse.json({
      success: true,
      data: {
        platformName: settings.platformName,
        platformEmail: settings.platformEmail,
        platformPhone: settings.platformPhone,
        serviceFee: settings.serviceFee.toString(),
        minDeposit: settings.minDeposit.toString(),
        maxDeposit: settings.maxDeposit.toString(),
        minWithdraw: settings.minWithdraw.toString(),
        maxWithdraw: settings.maxWithdraw.toString(),
        withdrawFee: settings.withdrawFee.toString(),
        promoCode: settings.promoCode,
        promoDiscount: settings.promoDiscount.toString(),
        promoMinAmount: settings.promoMinAmount.toString(),
        enableAutoDeposit: settings.enableAutoDeposit,
        enableManualDeposit: settings.enableManualDeposit,
      },
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/admin/settings - Cập nhật settings
export async function PUT(request: NextRequest) {
  try {
    const auth = verifyAdminAccess(request);
    if (auth.error) return auth.error;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json({ success: false, error: 'Database not available' }, { status: 503 });
    }

    const body = await request.json();
    const {
      platformName,
      platformEmail,
      platformPhone,
      serviceFee = 0,
      minDeposit,
      maxDeposit,
      minWithdraw = 50000,
      maxWithdraw = 10000000,
      withdrawFee = 0,
      promoCode = '',
      promoDiscount = 0,
      promoMinAmount = 0,
      enableAutoDeposit,
      enableManualDeposit,
    } = body;

    const cleanName = sanitizePlainText(platformName, 100);
    const cleanEmail = typeof platformEmail === 'string' ? platformEmail.trim().toLowerCase() : '';
    const cleanPhone = sanitizePlainText(platformPhone, 30);

    if (!cleanName || !cleanEmail || !isValidEmail(cleanEmail) || !cleanPhone) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tên nền tảng, email hợp lệ và số điện thoại hỗ trợ' },
        { status: 400 }
      );
    }

    const numericFields = {
      serviceFee: parseFloat(String(serviceFee)),
      minDeposit: parseInt(String(minDeposit), 10),
      maxDeposit: parseInt(String(maxDeposit), 10),
      minWithdraw: parseInt(String(minWithdraw), 10),
      maxWithdraw: parseInt(String(maxWithdraw), 10),
      withdrawFee: parseFloat(String(withdrawFee)),
      promoDiscount: parseFloat(String(promoDiscount)),
      promoMinAmount: parseInt(String(promoMinAmount), 10),
    };

    for (const [key, value] of Object.entries(numericFields)) {
      if (isNaN(value) || value < 0) {
        return NextResponse.json(
          { error: `${key} phải là số không âm hợp lệ` },
          { status: 400 }
        );
      }
    }

    if (
      numericFields.serviceFee > 100 ||
      numericFields.withdrawFee > 100 ||
      numericFields.promoDiscount > 100
    ) {
      return NextResponse.json(
        { error: 'Giá trị phần trăm không được vượt quá 100%' },
        { status: 400 }
      );
    }

    if (numericFields.minDeposit >= numericFields.maxDeposit) {
      return NextResponse.json(
        { error: 'Mức nạp tối thiểu phải nhỏ hơn mức nạp tối đa' },
        { status: 400 }
      );
    }

    if (numericFields.minWithdraw >= numericFields.maxWithdraw) {
      return NextResponse.json(
        { error: 'Minimum withdraw must be less than maximum withdraw' },
        { status: 400 }
      );
    }

    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings();
    }

    settings.platformName = cleanName;
    settings.platformEmail = cleanEmail;
    settings.platformPhone = cleanPhone;
    settings.serviceFee = numericFields.serviceFee;
    settings.minDeposit = numericFields.minDeposit;
    settings.maxDeposit = numericFields.maxDeposit;
    settings.minWithdraw = numericFields.minWithdraw;
    settings.maxWithdraw = numericFields.maxWithdraw;
    settings.withdrawFee = numericFields.withdrawFee;
    settings.promoCode = sanitizePlainText(promoCode, 40);
    settings.promoDiscount = numericFields.promoDiscount;
    settings.promoMinAmount = numericFields.promoMinAmount;
    if (typeof enableAutoDeposit === 'boolean') settings.enableAutoDeposit = enableAutoDeposit;
    if (typeof enableManualDeposit === 'boolean') settings.enableManualDeposit = enableManualDeposit;

    await settings.save();

    await logAction({
      action: 'update_settings',
      actor: auth.adminId,
      actorRole: 'admin',
      target: 'settings',
      targetId: settings._id.toString(),
      ipAddress: getClientIP(request),
      description: `Admin cập nhật cài đặt hệ thống (minDeposit=${settings.minDeposit}, maxDeposit=${settings.maxDeposit}, auto=${settings.enableAutoDeposit}, manual=${settings.enableManualDeposit})`,
    });

    return NextResponse.json({
      success: true,
      message: 'Settings updated successfully',
      data: {
        platformName: settings.platformName,
        platformEmail: settings.platformEmail,
        platformPhone: settings.platformPhone,
        serviceFee: settings.serviceFee.toString(),
        minDeposit: settings.minDeposit.toString(),
        maxDeposit: settings.maxDeposit.toString(),
        minWithdraw: settings.minWithdraw.toString(),
        maxWithdraw: settings.maxWithdraw.toString(),
        withdrawFee: settings.withdrawFee.toString(),
        promoCode: settings.promoCode,
        promoDiscount: settings.promoDiscount.toString(),
        promoMinAmount: settings.promoMinAmount.toString(),
        enableAutoDeposit: settings.enableAutoDeposit,
        enableManualDeposit: settings.enableManualDeposit,
      },
    });
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}