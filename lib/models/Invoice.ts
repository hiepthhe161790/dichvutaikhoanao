import mongoose, { Document, Schema } from 'mongoose';

export interface IInvoice extends Document {
  _id: mongoose.Types.ObjectId;
  userId: string;
  orderCode: number;
  amount: number;
  bonus: number;
  totalAmount: number;
  actualAmountPaid?: number;
  isReversed?: boolean;
  status: 'pending' | 'completed' | 'failed' | 'expired';
  description: string;
  paymentMethod: 'payos' | 'manual';
  bankAccountId?: string;
  paymentDate?: Date;
  expiresAt?: Date;
  qrCode?: string;
  checkoutUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },
    orderCode: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 10000,
    },
    bonus: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    actualAmountPaid: {
      type: Number,
    },
    isReversed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'expired'],
      default: 'pending',
      index: true,
    },
    description: {
      type: String,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['payos', 'manual'],
      default: 'payos',
    },
    bankAccountId: {
      type: String,
    },
    paymentDate: {
      type: Date,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 60 * 1000), // 30 minutes payment window
    },
    qrCode: {
      type: String,
    },
    checkoutUrl: {
      type: String,
    },
  },
  { timestamps: true }
);

// Partial TTL Index: Only auto-delete 'expired' unpaid invoices after 30 days; preserve 'completed' & 'failed' permanently
InvoiceSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
    partialFilterExpression: { status: 'expired' },
  }
);

InvoiceSchema.index({ userId: 1, status: 1, createdAt: -1 });

export default mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', InvoiceSchema);
