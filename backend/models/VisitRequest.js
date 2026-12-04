import mongoose from 'mongoose';

export const VISIT_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'INSIDE',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED',
];

const visitRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    visitorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Visitor',
      required: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    department: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, default: 'Guest' },
    purpose: { type: String, required: true, trim: true, maxlength: 500 },
    vehicleNumber: { type: String, trim: true, uppercase: true, default: '' },
    expectedArrival: { type: Date, required: true, default: Date.now },
    expectedDeparture: { type: Date, required: true },
    status: {
      type: String,
      enum: VISIT_STATUSES,
      default: 'PENDING',
      index: true,
    },
    source: {
      type: String,
      enum: ['PUBLIC_QR', 'ADMIN_ENTRY', 'HOST_INVITE'],
      default: 'PUBLIC_QR',
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, trim: true, default: '' },
    privacyConsentAccepted: { type: Boolean, default: true },
    privacyConsentAt: { type: Date, default: Date.now },
    claimTokenHash: { type: String, select: false, default: '' },
    gateName: { type: String, trim: true, default: 'Main Entrance Gate' },
  },
  { timestamps: true }
);

visitRequestSchema.index({ organizationId: 1, status: 1, createdAt: -1 });
visitRequestSchema.index({ organizationId: 1, hostId: 1, status: 1 });

export default mongoose.model('VisitRequest', visitRequestSchema);
