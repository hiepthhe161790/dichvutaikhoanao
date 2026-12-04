import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import Post from '@/lib/models/Post';
import { sanitizeRichHtml, isSafeImageUrl } from '@/lib/utils/html';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const { slug } = await params;

    const post = await Post.findOne({
      slug,
      isPublished: true
    });

    if (!post) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    const rawPost = post.toObject();
    rawPost.content = sanitizeRichHtml(rawPost.content);
    if (rawPost.image && !isSafeImageUrl(rawPost.image)) {
      delete rawPost.image;
    }

    return NextResponse.json({
      success: true,
      data: rawPost,
    });
  } catch (error) {
    console.error('Get post error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch post' },
      { status: 500 }
    );
  }
}
