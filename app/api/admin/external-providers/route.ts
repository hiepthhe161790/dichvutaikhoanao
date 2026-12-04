import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Provider from '@/lib/models/Provider';
import { encrypt } from '@/lib/crypto';
import { validateSafeExternalUrlWithDns } from '@/lib/integrations/engine';

// GET /api/admin/external-providers — Danh sách tất cả providers
export async function GET() {
  try {
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const providers = await Provider.find().select('-authValue').sort({ createdAt: -1 });
    return NextResponse.json({ success: true, data: providers });
  } catch (error) {
    console.error('GET external providers error:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch providers' }, { status: 500 });
  }
}

// POST /api/admin/external-providers — Tạo provider mới
export async function POST(request: NextRequest) {
  try {
    const conn = await connectDB();
    if (!conn) return NextResponse.json({ success: false, error: 'DB unavailable' }, { status: 503 });

    const body = await request.json();
    const {
      name,
      slug,
      description,
      baseUrl,
      authType,
      authParamName,
      authValue,
      endpoints,
      buyConfig,
      responseMap,
      requestsPerMinute,
      lowBalanceAlert,
    } = body;

    if (!name || !slug || !baseUrl || !authType || !authParamName || !authValue) {
      return NextResponse.json(
        { success: false, error: 'Thiếu các trường bắt buộc: name, slug, baseUrl, authType, authParamName, authValue' },
        { status: 400 }
      );
    }

    try {
      await validateSafeExternalUrlWithDns(String(baseUrl).trim());
    } catch (ssrfErr: any) {
      return NextResponse.json(
        { success: false, error: ssrfErr?.message || 'baseUrl không hợp lệ hoặc bị chặn bởi chính sách bảo mật SSRF' },
        { status: 400 }
      );
    }

    const exists = await Provider.findOne({ $or: [{ name: String(name).trim() }, { slug: String(slug).trim().toLowerCase() }] });
    if (exists) {
      return NextResponse.json(
        { success: false, error: 'Tên hoặc slug đã tồn tại' },
        { status: 409 }
      );
    }

    const encryptedAuthValue = encrypt(String(authValue));

    const provider = await Provider.create({
      name: String(name).trim(),
      slug: String(slug).trim().toLowerCase(),
      description: typeof description === 'string' ? description.trim() : undefined,
      baseUrl: String(baseUrl).trim(),
      authType,
      authParamName: String(authParamName).trim(),
      authValue: encryptedAuthValue,
      endpoints: endpoints || {},
      buyConfig: {
        method: buyConfig?.method || 'POST',
        productIdParam: buyConfig?.productIdParam || 'id',
        quantityParam: buyConfig?.quantityParam || 'amount',
        couponParam: buyConfig?.couponParam,
        extraBodyParams: buyConfig?.extraBodyParams,
      },
      responseMap: {
        successField: responseMap?.successField || 'status',
        successValue: responseMap?.successValue || 'success',
        dataField: responseMap?.dataField || 'data',
        transIdField: responseMap?.transIdField,
        errorMsgField: responseMap?.errorMsgField,
        itemFormat: responseMap?.itemFormat || 'pipe_separated',
        itemFields: responseMap?.itemFields || ['username', 'password'],
      },
      requestsPerMinute: Number(requestsPerMinute) > 0 ? Number(requestsPerMinute) : 60,
      lowBalanceAlert: lowBalanceAlert !== undefined ? Number(lowBalanceAlert) : undefined,
      status: ['active', 'inactive', 'testing'].includes(body.status) ? body.status : 'testing',
    });

    const safeProvider = provider.toObject();
    delete safeProvider.authValue;

    return NextResponse.json({ success: true, data: safeProvider }, { status: 201 });
  } catch (error) {
    console.error('POST external provider error:', error);
    return NextResponse.json({ success: false, error: 'Không thể tạo provider' }, { status: 500 });
  }
}
