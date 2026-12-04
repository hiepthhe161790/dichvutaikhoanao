import mongoose, { Schema, Document } from 'mongoose';

export type AccountType = 'email' | 'tiktok' | 'facebook' | 'shopee' | 'lazada' | 'gmail' | 'hotmail' | 'instagram' | 'twitter' | 'youtube' | 'twitch' | 'discord';

export interface IAccount extends Document {
  productId: mongoose.Types.ObjectId;
  accountType: AccountType; // Loại tài khoản
  username: string;
  password: string;
  email?: string;
  emailPassword?: string; // Mật khẩu email
  phone?: string;
  recoveryEmail?: string;
  recoveryPhone?: string;
  additionalInfo?: Record<string, any>; // Lưu các thông tin khác tuỳ loại
  raw?: string; // Lưu chuỗi nguyên bản khi Admin upload
  status: 'available' | 'sold' | 'reserved' | 'locked_temp';
  createdAt: Date;
  soldAt?: Date;
  soldTo?: mongoose.Types.ObjectId; // User ID khi bán
  notes?: string;
}

const AccountSchema: Schema = new Schema(
  {
    productId: { 
      type: Schema.Types.ObjectId, 
      required: true, 
      index: true,
      ref: 'Product'
    },
    accountType: { 
      type: String, 
      required: true, 
      enum: ['email', 'tiktok', 'facebook', 'shopee', 'lazada', 'gmail', 'hotmail', 'instagram', 'twitter', 'youtube', 'twitch', 'discord'],
      index: true
    },
    username: { 
      type: String, 
      required: true, 
      index: true 
    },
    password: { 
      type: String, 
      required: true 
    },
    email: { type: String },
    emailPassword: { 
      type: String,
      default: undefined
    },
    phone: { type: String },
    recoveryEmail: { type: String },
    recoveryPhone: { type: String },
    additionalInfo: { 
      type: Schema.Types.Mixed,
      default: {} 
    }, // Lưu followers, coins, level, v.v.
    raw: { type: String },
    status: { 
      type: String, 
      required: true, 
      enum: ['available', 'sold', 'reserved', 'locked_temp'],
      index: true,
      default: 'available'
    },
    soldAt: { type: Date },
    soldTo: { type: Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String },
  },
  { timestamps: true, strict: false }
);

// Compound indexes for fast queries & per-product uniqueness
AccountSchema.index({ productId: 1, username: 1 }, { unique: true });
AccountSchema.index({ productId: 1, status: 1 });
AccountSchema.index({ productId: 1, createdAt: -1 });
AccountSchema.index({ status: 1, createdAt: -1 });
AccountSchema.index({ accountType: 1, status: 1 });

export default mongoose.models.Account || mongoose.model<IAccount>('Account', AccountSchema);
