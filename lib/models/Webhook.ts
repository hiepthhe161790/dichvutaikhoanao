import mongoose, { Document, Schema } from 'mongoose';

export interface IWebhookData {
  accountNumber: string;
  amount: number;
  description: string;
  reference?: string;
  transactionDateTime: string;
  virtualAccountNumber?: string;
  counterAccountBankId?: string;
  counterAccountBankName?: string;
  counterAccountName?: string;
  counterAccountNumber?: string;
  virtualAccountName?: string;
  currency?: string;
  orderCode?: string | number;
  paymentLinkId?: string;
  code?: string;
  desc?: string;
}

export interface IWebhook extends Document {
  _id: mongoose.Types.ObjectId;
  code: string;
  desc: string;
  success: boolean;
  data: IWebhookData;
  signature: string;
  isSignatureValid?: boolean;
  status: 'pending' | 'completed' | 'expired' | 'mismatch';
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookDataSchema = new Schema<IWebhookData>(
  {
    accountNumber: { type: String },
    amount: { type: Number },
    description: { type: String },
    reference: { type: String },
    transactionDateTime: { type: String },
    virtualAccountNumber: { type: String, default: '' },
    counterAccountBankId: { type: String, default: '' },
    counterAccountBankName: { type: String, default: '' },
    counterAccountName: { type: String, default: '' },
    counterAccountNumber: { type: String, default: '' },
    virtualAccountName: { type: String, default: '' },
    currency: { type: String, default: 'VND' },
    orderCode: { type: Schema.Types.Mixed },
    paymentLinkId: { type: String },
    code: { type: String, default: '00' },
    desc: { type: String, default: 'success' },
  },
  { strict: false }
);

const WebhookSchema = new Schema<IWebhook>(
  {
    code: { type: String, default: '00' },
    desc: { type: String, default: 'success' },
    success: { type: Boolean, default: true },
    data: { type: WebhookDataSchema },
    signature: { type: String },
    isSignatureValid: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'completed', 'expired', 'mismatch'],
      default: 'pending',
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
  }
);

// Partial TTL Index: Only auto-delete pending/expired webhooks after 24h; preserve 'completed' & 'mismatch' audit records
WebhookSchema.index(
  { expiresAt: 1 },
  {
    expireAfterSeconds: 0,
    partialFilterExpression: { status: { $in: ['pending', 'expired'] } },
  }
);

// Partial unique index on non-empty string reference to prevent duplicate webhook processing without colliding on empty/null
WebhookSchema.index(
  { 'data.reference': 1 },
  {
    unique: true,
    partialFilterExpression: { 'data.reference': { $type: 'string', $gt: '' } },
  }
);

WebhookSchema.index({ 'data.description': 1 });
WebhookSchema.index({ 'data.orderCode': 1 });

export default mongoose.models.Webhook || mongoose.model<IWebhook>('Webhook', WebhookSchema);
