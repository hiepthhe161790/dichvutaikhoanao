import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Post from '@/lib/models/Post';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { sanitizeRichHtml, sanitizePlainText, isSafeImageUrl } from '@/lib/utils/html';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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

// GET /api/admin/posts - Lấy tất cả posts (cho admin)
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

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const rawLimit = Number.parseInt(searchParams.get('limit') || '10', 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 10;
    const search = searchParams.get('search')?.trim();

    const query: Record<string, unknown> = {};

    if (category) {
      query.category = category;
    }

    if (search) {
      const safeRegex = escapeRegex(search);
      query.$or = [
        { title: { $regex: safeRegex, $options: 'i' } },
        { excerpt: { $regex: safeRegex, $options: 'i' } },
        { content: { $regex: safeRegex, $options: 'i' } },
      ];
    }

    const [total, posts] = await Promise.all([
      Post.countDocuments(query),
      Post.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: posts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get admin posts error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch posts' },
      { status: 500 }
    );
  }
}

// POST /api/admin/posts - Tạo post mới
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
    const { title, content, excerpt, author, category, tags, slug, image, isPublished } = body;

    if (
      typeof title !== 'string' || !title.trim() ||
      typeof content !== 'string' || !content.trim() ||
      typeof excerpt !== 'string' || !excerpt.trim()
    ) {
      return NextResponse.json(
        { success: false, error: 'Title, content, and excerpt are required' },
        { status: 400 }
      );
    }

    const normalizedSlug =
      typeof slug === 'string' && slug.trim()
        ? slug.trim()
        : title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    if (normalizedSlug) {
      const existingPost = await Post.findOne({ slug: normalizedSlug }).lean();
      if (existingPost) {
        return NextResponse.json(
          { success: false, error: 'Slug already exists' },
          { status: 400 }
        );
      }
    }

    if (typeof image === 'string' && image.trim() && !isSafeImageUrl(image)) {
      return NextResponse.json(
        { success: false, error: 'Đường dẫn ảnh bìa không hợp lệ (chỉ hỗ trợ http/https hoặc đường dẫn nội bộ)' },
        { status: 400 }
      );
    }

    const sanitizedContent = sanitizeRichHtml(content.trim());
    const cleanTitle = sanitizePlainText(title, 200);
    const cleanExcerpt = sanitizePlainText(excerpt, 500);
    const cleanAuthor = typeof author === 'string' && author.trim() ? sanitizePlainText(author, 80) : 'Admin';

    if (!cleanTitle || !sanitizedContent.trim() || !cleanExcerpt) {
      return NextResponse.json(
        { success: false, error: 'Nội dung bài viết không hợp lệ sau khi làm sạch bảo mật' },
        { status: 400 }
      );
    }

    const post = new Post({
      title: cleanTitle,
      content: sanitizedContent,
      excerpt: cleanExcerpt,
      author: cleanAuthor,
      category: typeof category === 'string' && category.trim() ? sanitizePlainText(category, 50) : 'general',
      tags: Array.isArray(tags)
        ? tags.filter((t): t is string => typeof t === 'string').map((t) => sanitizePlainText(t, 40)).filter(Boolean)
        : [],
      slug: normalizedSlug,
      image: typeof image === 'string' && image.trim() ? image.trim() : undefined,
      isPublished: typeof isPublished === 'boolean' ? isPublished : false,
    });

    await post.save();

    return NextResponse.json(
      {
        success: true,
        message: 'Post created successfully',
        data: post,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create post error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create post' },
      { status: 500 }
    );
  }
}
