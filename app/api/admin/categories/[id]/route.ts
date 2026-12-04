import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Category from '@/lib/models/Category';
import Product from '@/lib/models/Product';
import { invalidateCacheByPrefix } from '@/lib/cache-helper';

// GET /api/admin/categories/[id] - Lấy chi tiết category
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json({ success: false, error: 'Invalid category ID' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const category = await Category.findById(params.id);
    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Category not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: category,
    });
  } catch (error) {
    console.error('Get category error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to get category' },
      { status: 500 }
    );
  }
}

// PUT /api/admin/categories/[id] - Cập nhật category
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json({ success: false, error: 'Invalid category ID' }, { status: 400 });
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
    if (typeof body.name === 'string' && body.name.trim()) updateData.name = body.name.trim();
    if (typeof body.description === 'string') updateData.description = body.description.trim();
    if (typeof body.icon === 'string') updateData.icon = body.icon.trim();
    if (typeof body.image === 'string') updateData.image = body.image.trim();
    if (body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))) {
      updateData.displayOrder = Number(body.displayOrder);
    }
    if (body.status === 'active' || body.status === 'inactive') {
      updateData.status = body.status;
    }

    const category = await Category.findByIdAndUpdate(params.id, { $set: updateData }, { new: true });

    if (!category) {
      return NextResponse.json(
        { success: false, error: 'Category not found' },
        { status: 404 }
      );
    }

    await invalidateCacheByPrefix('categories:');
    await invalidateCacheByPrefix('products:');

    return NextResponse.json({
      success: true,
      message: 'Category updated successfully',
      data: category,
    });
  } catch (error) {
    console.error('Update category error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update category' },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/categories/[id] - Xóa category (chặn xóa nếu còn sản phẩm)
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json({ success: false, error: 'Invalid category ID' }, { status: 400 });
    }
    const conn = await connectDB();
    if (!conn) {
      return NextResponse.json(
        { success: false, error: 'Database not available' },
        { status: 503 }
      );
    }

    const linkedProductCount = await Product.countDocuments({ category: params.id });
    if (linkedProductCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Danh mục đang chứa ${linkedProductCount} sản phẩm. Vui lòng chuyển sản phẩm sang danh mục khác hoặc tạm ẩn danh mục thay vì xóa.`,
        },
        { status: 400 }
      );
    }

    const result = await Category.findByIdAndDelete(params.id);
    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Category not found' },
        { status: 404 }
      );
    }

    await invalidateCacheByPrefix('categories:');
    await invalidateCacheByPrefix('products:');

    return NextResponse.json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error) {
    console.error('Delete category error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete category' },
      { status: 500 }
    );
  }
}
