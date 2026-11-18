import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import FAQ from '@/lib/models/FAQ';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

function verifyAdminRequest(request: NextRequest) {
  const token = getTokenFromCookies(request);
  if (!token) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return NextResponse.json(
      { success: false, error: 'Invalid token' },
      { status: 401 }
    );
  }

  if (decoded.role !== 'admin') {
    return NextResponse.json(
      { success: false, error: 'Forbidden - Admin access required' },
      { status: 403 }
    );
  }

  return null;
}

// GET /api/admin/faq - Lấy tất cả FAQ (cho admin)
export async function GET(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const faqs = await FAQ.find({})
      .sort({ category: 1, order: 1, createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: faqs,
    });
  } catch (error) {
    console.error('Get admin FAQ error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch FAQs' },
      { status: 500 }
    );
  }
}

// POST /api/admin/faq - Tạo FAQ mới
export async function POST(request: NextRequest) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { question, answer, category, isActive, order } = body;

    if (typeof question !== 'string' || !question.trim() || typeof answer !== 'string' || !answer.trim()) {
      return NextResponse.json(
        { success: false, error: 'Question and answer are required' },
        { status: 400 }
      );
    }

    const faq = new FAQ({
      question: question.trim(),
      answer: answer.trim(),
      category: typeof category === 'string' && category.trim() ? category.trim() : 'general',
      isActive: typeof isActive === 'boolean' ? isActive : true,
      order: typeof order === 'number' && Number.isFinite(order) ? order : 0,
    });

    await faq.save();

    return NextResponse.json(
      {
        success: true,
        message: 'FAQ created successfully',
        data: faq,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create FAQ error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create FAQ' },
      { status: 500 }
    );
  }
}
