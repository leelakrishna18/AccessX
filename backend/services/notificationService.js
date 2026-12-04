import Notification from '../models/Notification.js';
import User from '../models/User.js';

export async function createNotification({
  organizationId,
  recipientId,
  recipientRole,
  type,
  title,
  message,
  relatedVisitId,
  relatedAlertId,
}) {
  return Notification.create({
    organizationId,
    recipientId,
    recipientRole,
    type,
    title,
    message,
    relatedVisitId,
    relatedAlertId,
  });
}

export async function notifyAdmins({
  organizationId,
  type,
  title,
  message,
  relatedVisitId,
  relatedAlertId,
}) {
  const admins = await User.find({
    organizationId,
    role: { $in: ['SUPER_ADMIN', 'ORG_ADMIN'] },
    isActive: true,
  }).select('_id role');

  if (!admins.length) return [];

  const docs = admins.map((admin) => ({
    organizationId,
    recipientId: admin._id,
    recipientRole: admin.role,
    type,
    title,
    message,
    relatedVisitId,
    relatedAlertId,
  }));

  return Notification.insertMany(docs);
}
