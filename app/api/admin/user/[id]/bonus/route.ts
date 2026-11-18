import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import User from '@/lib/models/User';
import { getTokenFromCookies } from '@/lib/auth';
import { verifyToken } from '@/lib/jwt';

// PATCH /api/admin/user/[id]/bonus - Update user bonus percentage
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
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
        { success: false, error: 'Only admin can update bonus percentage' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: 'Invalid user ID' },
        { status: 400 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { bonusPercentage } = body;

    if (typeof bonusPercentage !== 'number' || !Number.isFinite(bonusPercentage)) {
      return NextResponse.json(
        { success: false, error: 'bonusPercentage must be a finite number' },
        { status: 400 }
      );
    }

    if (bonusPercentage < 0 || bonusPercentage > 100) {
      return NextResponse.json(
        { success: false, error: 'bonusPercentage must be between 0 and 100' },
        { status: 400 }
      );
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: { bonusPercentage } },
      { new: true }
    );

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Bonus percentage updated to ${bonusPercentage}%`,
      data: {
        userId: user._id,
        fullName: user.fullName,
        email: user.email,
        bonusPercentage: user.bonusPercentage,
      },
    });
  } catch (error) {
    console.error('Error updating bonus:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update bonus percentage' },
      { status: 500 }
    );
  }
}
