import Notification from '../models/Notification.js';

export async function listNotifications(req, res, next) {
  try {
    const filter = {
      organizationId: req.user.organizationId,
      $or: [
        { recipientId: req.user._id },
        { recipientId: null, recipientRole: req.user.role },
      ],
    };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    return res.json({ notifications, unreadCount });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.user.organizationId,
        recipientId: req.user._id,
      },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!notif) {
      return res.status(404).json({ message: 'Notification not found.' });
    }

    return res.json({ notification: notif });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      {
        organizationId: req.user.organizationId,
        recipientId: req.user._id,
        isRead: false,
      },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
}
