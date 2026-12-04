import mongoose from 'mongoose';

const accessPassSchema = new mongoose.Schema(
  {
    passCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    visitRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitRequest',
      required: true,
      unique: true,
    },
    visitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Only the SHA-256 hash of the opaque QR token is stored in the database.
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
      select: false,
    },
    // Non-secret random nonce combined with server env secret to derive the QR token when authorized.
    tokenNonce: {
      type: String,
      required: true,
      select: false,
    },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true, index: true },
    usedForEntry: { type: Boolean, default: false, index: true },
    usedAt: { type: Date },
    isRevoked: { type: Boolean, default: false, index: true },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    revokedAt: { type: Date },
    revokeReason: { type: String, trim: true, default: '' },
    failedScanCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('AccessPass', accessPassSchema);
