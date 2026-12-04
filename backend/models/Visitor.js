import mongoose from 'mongoose';

const visitorSchema = new mongoose.Schema(
  {
    visitorCode: {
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
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, trim: true, lowercase: true, default: '' },
    companyOrOrganization: { type: String, trim: true, default: '', maxlength: 140 },
    defaultCategory: { type: String, trim: true, default: 'Guest' },
    vehicleNumber: { type: String, trim: true, uppercase: true, default: '' },
    isBlocked: { type: Boolean, default: false, index: true },
    blockedReason: { type: String, trim: true, default: '' },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    blockedAt: { type: Date },
    totalVisits: { type: Number, default: 0 },
    lastVisitAt: { type: Date },
  },
  { timestamps: true }
);

visitorSchema.index({ organizationId: 1, mobile: 1 }, { unique: true });
visitorSchema.index({ fullName: 'text', mobile: 'text', visitorCode: 'text' });

export default mongoose.model('Visitor', visitorSchema);
