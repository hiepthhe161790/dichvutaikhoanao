import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Account from '@/lib/models/Account';
import Product from '@/lib/models/Product';
import { ROLE_POLICIES, Role } from '@/lib/config/permissions';
import { logAdminAction } from '@/lib/admin-logger';
import { syncProductStockAndStatus } from '@/lib/utils/product-sync';

// POST /api/admin/accounts/delete - Xóa accounts theo danh sách ID
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const role = request.headers.get('x-user-role') as Role;
    const policy = ROLE_POLICIES[role];
    if (!policy?.actions?.deleteAccount) {
      return NextResponse.json(
        { success: false, error: 'Tài khoản của bạn không có quyền thực hiện hành động này.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { accountIds, productId } = body;

    if (!accountIds || !Array.isArray(accountIds) || accountIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid accountIds' },
        { status: 400 }
      );
    }

    const validIds = accountIds.filter(
      (id: unknown): id is string => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id)
    );
    if (validIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Danh sách ID tài khoản không hợp lệ' },
        { status: 400 }
      );
    }

    // Truy vấn tất cả productId bị ảnh hưởng TRƯỚC khi xóa (kể cả khi client không gửi productId)
    const affectedProductIds = await Account.distinct('productId', {
      _id: { $in: validIds },
    });
    if (productId && mongoose.Types.ObjectId.isValid(productId)) {
      const existsInSet = affectedProductIds.some((p) => p.toString() === String(productId));
      if (!existsInSet) {
        affectedProductIds.push(new mongoose.Types.ObjectId(productId));
      }
    }

    // Không cho phép xóa nhầm các tài khoản đã bán ('sold') để bảo toàn đối soát đơn hàng lịch sử
    const result = await Account.deleteMany({
      _id: { $in: validIds },
      status: { $ne: 'sold' },
    });

    await Promise.all(affectedProductIds.map((pid) => syncProductStockAndStatus(pid)));

    let productName = 'nhiều sản phẩm';
    if (affectedProductIds.length === 1) {
      const product = await Product.findById(affectedProductIds[0]).select('title').lean<{ title?: string }>();
      if (product?.title) {
        productName = product.title;
      }
    }

    await logAdminAction(request, {
      action: 'delete',
      resource: 'account',
      description: `Đã xóa ${result.deletedCount} tài khoản khả dụng thuộc sản phẩm [${productName}].`,
    });

    return NextResponse.json({
      success: true,
      message: `Deleted ${result.deletedCount} accounts`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error('Delete accounts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete accounts' },
      { status: 500 }
    );
  }
}
