import mongoose, { Schema, Document } from 'mongoose';

export type TransactionType = 'deposit' | 'withdraw' | 'purchase' | 'refund' | 'admin_adjust';
export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'cancelled';
export type TransactionMethod =
  | 'bank'
  | 'wallet'
  | 'credit_card'
  | 'crypto'
  | 'payos'
  | 'manual'
  | 'card'
  | 'system';

export interface ITransaction extends Document {
  userId: mongoose.Types.ObjectId;
  type: TransactionType;
  amount: number;
  status: TransactionStatus;
  method: TransactionMethod;
  description?: string;
  relatedOrderId?: mongoose.Types.ObjectId;
  relatedModel?: 'Order' | 'ServiceOrder' | 'Invoice' | 'CardDeposit';
  balanceBefore: number;
  balanceAfter: number;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema: Schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
      ref: 'User',
    },
    type: {
      type: String,
      enum: ['deposit', 'withdraw', 'purchase', 'refund', 'admin_adjust'],
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'cancelled'],
      default: 'completed',
      index: true,
    },
    method: {
      type: String,
      enum: ['bank', 'wallet', 'credit_card', 'crypto', 'payos', 'manual', 'card', 'system'],
      required: true,
    },
    description: { type: String },
    relatedOrderId: {
      type: Schema.Types.ObjectId,
      refPath: 'relatedModel',
    },
    relatedModel: {
      type: String,
      enum: ['Order', 'ServiceOrder', 'Invoice', 'CardDeposit'],
    },
    balanceBefore: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

TransactionSchema.index({ userId: 1, createdAt: -1 });
TransactionSchema.index({ type: 1, status: 1 });

export default mongoose.models.Transaction || mongoose.model<ITransaction>('Transaction', TransactionSchema);
