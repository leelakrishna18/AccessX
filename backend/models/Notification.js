import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    recipientRole: {
      type: String,
      enum: ['SUPER_ADMIN', 'ORG_ADMIN', 'SECURITY', 'HOST'],
    },
    type: {
      type: String,
      enum: [
        'NEW_VISIT_REQUEST',
        'VISITOR_ARRIVED',
        'VISITOR_REJECTED',
        'SECURITY_ALERT',
        'OVERSTAY_WARNING',
        'PASS_ISSUED',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    relatedVisitId: { type: mongoose.Schema.Types.ObjectId, ref: 'VisitRequest' },
    relatedAlertId: { type: mongoose.Schema.Types.ObjectId, ref: 'SecurityAlert' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
