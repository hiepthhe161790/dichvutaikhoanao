import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  phone: string;
  fullName: string;
  password: string;
  avatar?: string;
  role: 'customer' | 'admin' | 'seller' | 'staff';
  status: 'active' | 'blocked' | 'pending';
  balance: number;
  bonusPercentage: number;
  totalPurchased: number;
  totalSpent: number;
  apiKey?: string;
  apiEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
  tokenVersion?: number;
  resetPasswordCode?: string;
  resetPasswordExpires?: Date;
  resetPasswordAttempts?: number;
}

const UserSchema: Schema = new Schema(
  {
    email: { 
      type: String, 
      required: true, 
      unique: true,
      lowercase: true,
      index: true
    },
    phone: { 
      type: String, 
      required: true, 
      unique: true,
      index: true 
    },
    fullName: { 
      type: String, 
      required: true 
    },
    password: { 
      type: String, 
      required: true 
    },
    avatar: { type: String },
    role: { 
      type: String, 
      enum: ['customer', 'admin', 'seller', 'staff'],
      default: 'customer',
      index: true
    },
    status: { 
      type: String, 
      enum: ['active', 'blocked', 'pending'],
      default: 'active',
      index: true
    },
    balance: { 
      type: Number, 
      default: 0 
    },
    bonusPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    totalPurchased: { 
      type: Number, 
      default: 0 
    },
    totalSpent: { 
      type: Number, 
      default: 0 
    },
    apiKey: {
      type: String,
      unique: true,
      sparse: true,
      select: false
    },
    apiEnabled: {
      type: Boolean,
      default: true
    },
    lastLogin: { type: Date },
    tokenVersion: { type: Number, default: 0 },
    resetPasswordCode: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    resetPasswordAttempts: { type: Number, default: 0, select: false },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
