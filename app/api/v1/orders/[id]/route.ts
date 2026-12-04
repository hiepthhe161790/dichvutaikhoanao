import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { authenticateApiKey } from '@/lib/api-auth';
import Order from '@/lib/models/Order';
import ServiceOrder from '@/lib/models/ServiceOrder';
import { decrypt } from '@/lib/encryption';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authenticateApiKey(request);
    if (auth.error || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { user } = auth;
    const resolvedParams = await params;
    const orderId = resolvedParams.id;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ success: false, error: 'Invalid order ID' }, { status: 400 });
    }

    const serviceOrder = await ServiceOrder.findOne({ _id: orderId, userId: user._id }).lean<any>();
    if (serviceOrder) {
      return NextResponse.json({
        success: true,
        data: {
          id: serviceOrder._id,
          type: 'service',
          status: serviceOrder.status,
          totalPrice: serviceOrder.totalPrice,
          createdAt: serviceOrder.createdAt,
          note: serviceOrder.note,
          links: serviceOrder.productLinks,
        },
      });
    }

    const accountOrder = (await Order.findOne({ _id: orderId, userId: user._id })
      .populate('productId', 'title platform')
      .lean()) as any;

    if (accountOrder) {
      const hideCredentials =
        accountOrder.status === 'refunded' || accountOrder.status === 'cancelled';

      return NextResponse.json({
        success: true,
        data: {
          id: accountOrder._id,
          type: 'account',
          status: accountOrder.status,
          totalPrice: accountOrder.totalPrice,
          createdAt: accountOrder.createdAt,
          accounts: hideCredentials
            ? []
            : (accountOrder.accounts || []).map((acc: any) => ({
                username: acc.username,
                password: decrypt(acc.password),
                email: acc.email,
                emailPassword: acc.emailPassword ? decrypt(acc.emailPassword) : undefined,
                phone: acc.phone,
                additionalInfo: acc.additionalInfo,
                raw: acc.raw ? decrypt(acc.raw) : undefined,
              })),
        },
      });
    }

    return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
  } catch (error) {
    console.error('API v1 /orders/[id] error:', error);
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
