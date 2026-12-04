import mongoose from 'mongoose';

export const ALERT_TYPES = [
  'EXPIRED_QR_SCAN',
  'REUSED_QR_SCAN',
  'REVOKED_PASS_SCAN',
  'INVALID_QR_SCAN',
  'WRONG_ORG_SCAN',
  'REPEATED_FAILED_SCANS',
  'OVERSTAY_VISITOR',
  'BLOCKED_VISITOR_ATTEMPT',
  'SUSPICIOUS_ACTIVITY',
];

export const ALERT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const securityAlertSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ALERT_TYPES,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ALERT_SEVERITIES,
      default: 'MEDIUM',
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    visitorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Visitor' },
    visitRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'VisitRequest' },
    accessPassId: { type: mongoose.Schema.Types.ObjectId, ref: 'AccessPass' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    gateName: { type: String, trim: true, default: 'Main Entrance Gate' },
    status: {
      type: String,
      enum: ['OPEN', 'RESOLVED'],
      default: 'OPEN',
      index: true,
    },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
    resolutionNotes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

securityAlertSchema.index({ organizationId: 1, status: 1, createdAt: -1 });

export default mongoose.model('SecurityAlert', securityAlertSchema);
