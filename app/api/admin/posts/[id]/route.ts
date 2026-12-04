import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Post from '@/lib/models/Post';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';
import { sanitizeRichHtml, sanitizePlainText, isSafeImageUrl } from '@/lib/utils/html';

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

// PUT /api/admin/posts/[id] - Cập nhật post
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Post ID' },
        { status: 400 }
      );
    }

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
      const existingPost = await Post.findOne({ slug: normalizedSlug, _id: { $ne: id } }).lean();
      if (existingPost) {
        return NextResponse.json(
          { success: false, error: 'Slug already exists' },
          { status: 400 }
        );
      }
    }

    if (typeof image === 'string' && image.trim() && !isSafeImageUrl(image)) {
      return NextResponse.json(
        { success: false, error: 'Đường dẫn ảnh bìa không hợp lệ' },
        { status: 400 }
      );
    }

    const sanitizedContent = sanitizeRichHtml(content.trim());
    const cleanTitle = sanitizePlainText(title, 200);
    const cleanExcerpt = sanitizePlainText(excerpt, 500);

    if (!cleanTitle || !sanitizedContent.trim() || !cleanExcerpt) {
      return NextResponse.json(
        { success: false, error: 'Nội dung bài viết không hợp lệ' },
        { status: 400 }
      );
    }

    const updatedPost = await Post.findByIdAndUpdate(
      id,
      {
        title: cleanTitle,
        content: sanitizedContent,
        excerpt: cleanExcerpt,
        author: typeof author === 'string' && author.trim() ? sanitizePlainText(author, 80) : 'Admin',
        category: typeof category === 'string' && category.trim() ? sanitizePlainText(category, 50) : 'general',
        tags: Array.isArray(tags)
          ? tags.filter((t): t is string => typeof t === 'string').map((t) => sanitizePlainText(t, 40)).filter(Boolean)
          : [],
        slug: normalizedSlug,
        image: typeof image === 'string' && image.trim() ? image.trim() : undefined,
        ...(typeof isPublished === 'boolean' ? { isPublished } : {}),
      },
      { new: true }
    );

    if (!updatedPost) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Post updated successfully',
      data: updatedPost,
    });
  } catch (error) {
    console.error('Update post error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update post' },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/posts/[id] - Cập nhật một phần (ví dụ: toggle isPublished)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Post ID' },
        { status: 400 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (typeof body.title === 'string' && body.title.trim()) {
      updateData.title = sanitizePlainText(body.title, 200);
    }
    if (typeof body.content === 'string' && body.content.trim()) {
      updateData.content = sanitizeRichHtml(body.content.trim());
    }
    if (typeof body.excerpt === 'string' && body.excerpt.trim()) {
      updateData.excerpt = sanitizePlainText(body.excerpt, 500);
    }
    if (typeof body.author === 'string' && body.author.trim()) {
      updateData.author = sanitizePlainText(body.author, 80);
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      updateData.category = sanitizePlainText(body.category, 50);
    }
    if (Array.isArray(body.tags)) {
      updateData.tags = body.tags
        .filter((t: unknown): t is string => typeof t === 'string')
        .map((t: string) => sanitizePlainText(t, 40))
        .filter(Boolean);
    }
    if (typeof body.slug === 'string' && body.slug.trim()) {
      const normalizedSlug = body.slug.trim();
      const existingPost = await Post.findOne({ slug: normalizedSlug, _id: { $ne: id } }).lean();
      if (existingPost) {
        return NextResponse.json(
          { success: false, error: 'Slug already exists' },
          { status: 400 }
        );
      }
      updateData.slug = normalizedSlug;
    }
    if (typeof body.image === 'string') {
      const trimmedImg = body.image.trim();
      if (trimmedImg && !isSafeImageUrl(trimmedImg)) {
        return NextResponse.json({ success: false, error: 'Đường dẫn ảnh bìa không hợp lệ' }, { status: 400 });
      }
      updateData.image = trimmedImg || undefined;
    }
    if (typeof body.isPublished === 'boolean') {
      updateData.isPublished = body.isPublished;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid fields provided for update' },
        { status: 400 }
      );
    }

    const updatedPost = await Post.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true }
    );

    if (!updatedPost) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Post updated successfully',
      data: updatedPost,
    });
  } catch (error) {
    console.error('Patch post error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update post' },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/posts/[id] - Xóa post
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = verifyAdminRequest(request);
    if (authError) return authError;

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Post ID' },
        { status: 400 }
      );
    }

    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const deletedPost = await Post.findByIdAndDelete(id);

    if (!deletedPost) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Post deleted successfully',
    });
  } catch (error) {
    console.error('Delete post error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete post' },
      { status: 500 }
    );
  }
}
