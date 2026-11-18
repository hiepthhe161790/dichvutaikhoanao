import mongoose, { Document, Schema } from 'mongoose';

export interface IInvoice extends Document {
  _id: mongoose.Types.ObjectId;
  userId: string; // User ID who created the invoice
  orderCode: number; // Unique order code
  amount: number; // Invoice amount (VND)
  bonus: number; // Bonus amount
  totalAmount: number; // Total = amount + bonus
  status: 'pending' | 'completed' | 'failed' | 'expired'; // Payment status
  description: string; // Invoice description
  paymentMethod: 'payos' | 'manual'; // Payment method used
  bankAccountId?: string; // Bank account ID for manual payment
  paymentDate?: Date; // When payment was completed
  expiresAt?: Date; // When pending invoice expires
  qrCode?: string; // PayOS QR code for payment
  checkoutUrl?: string; // PayOS checkout URL
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    userId: { 
      type: String, 
      required: true,
      index: true 
    },
    orderCode: { 
      type: Number, 
      required: true,
      unique: true,
      index: true 
    },
    amount: { 
      type: Number, 
      required: true,
      min: 10000 
    },
    bonus: { 
      type: Number, 
      default: 0,
      min: 0 
    },
    totalAmount: { 
      type: Number, 
      required: true 
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'expired'],
      default: 'pending',
      index: true
    },
    description: { 
      type: String, 
      required: true 
    },
    paymentMethod: { 
      type: String,
      enum: ['payos', 'manual'],
      default: 'payos' 
    },
    bankAccountId: {
      type: String,
    },
    paymentDate: { 
      type: Date 
    },
    expiresAt: { 
      type: Date, 
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days for non-completed
    },
    qrCode: {
      type: String
    },
    checkoutUrl: {
      type: String
    }
  },
  { timestamps: true }
);

// Partial TTL Index: Only auto-delete non-completed invoices after expiresAt; NEVER delete 'completed' revenue records
InvoiceSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: { status: { $in: ['pending', 'failed', 'expired'] } }
  }
);

// Compound index for fast queries
InvoiceSchema.index({ userId: 1, status: 1, createdAt: -1 });

export default mongoose.models.Invoice || mongoose.model<IInvoice>('Invoice', InvoiceSchema);
