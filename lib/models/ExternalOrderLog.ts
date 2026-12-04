import mongoose, { Schema, Document } from 'mongoose';

/**
 * Log mọi giao dịch với API ngoài.
 * Dùng để debug, đối soát timeout và theo dõi chi tiết từng request.
 */
export interface IExternalOrderLog extends Document {
  localOrderId?: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  localProductId?: mongoose.Types.ObjectId;
  heldAmount?: number;
  reconciledAt?: Date;
  providerId: mongoose.Types.ObjectId;
  mappingId: mongoose.Types.ObjectId;
  externalProductId: string;
  quantity: number;

  status: 'success' | 'failed' | 'pending';
  externalOrderId?: string;
  parsedAccounts?: Array<{
    username: string;
    password: string;
    email?: string;
    [key: string]: string | undefined;
  }>;

  rawRequest: mongoose.Schema.Types.Mixed;
  rawResponse: mongoose.Schema.Types.Mixed;
  errorMessage?: string;
  durationMs: number;

  createdAt: Date;
}

const ExternalOrderLogSchema: Schema = new Schema(
  {
    localOrderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    localProductId: { type: Schema.Types.ObjectId, ref: 'Product' },
    heldAmount: { type: Number, default: 0 },
    reconciledAt: { type: Date },
    providerId: { type: Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
    mappingId: { type: Schema.Types.ObjectId, ref: 'ProductProviderMapping', required: true },
    externalProductId: { type: String, required: true },
    quantity: { type: Number, required: true },

    status: {
      type: String,
      enum: ['success', 'failed', 'pending'],
      default: 'pending',
      index: true,
    },
    externalOrderId: { type: String, index: true },
    parsedAccounts: [{ type: Schema.Types.Mixed }],

    rawRequest: { type: Schema.Types.Mixed },
    rawResponse: { type: Schema.Types.Mixed },
    errorMessage: { type: String },
    durationMs: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

ExternalOrderLogSchema.index({ providerId: 1, createdAt: -1 });
ExternalOrderLogSchema.index({ status: 1, createdAt: -1 });

// Partial TTL Index: Auto-expire resolved ('success' / 'failed') logs after 15 days; NEVER delete 'pending' logs
ExternalOrderLogSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: 15 * 24 * 60 * 60,
    partialFilterExpression: { status: { $in: ['success', 'failed'] } },
  }
);

export default mongoose.models.ExternalOrderLog ||
  mongoose.model<IExternalOrderLog>('ExternalOrderLog', ExternalOrderLogSchema);
