import SecurityAlert from '../models/SecurityAlert.js';
import { notifyAdmins } from '../services/notificationService.js';
import { checkOverstayVisitors } from '../services/overstayService.js';

export async function listAlerts(req, res, next) {
  try {
    await checkOverstayVisitors(req.user.organizationId);

    const { status, severity, type, page = 1, limit = 20 } = req.query;
    const filter = { organizationId: req.user.organizationId };
    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (type) filter.type = type;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [alerts, total, openCount] = await Promise.all([
      SecurityAlert.find(filter)
        .populate('visitorId', 'visitorCode fullName mobile')
        .populate('visitRequestId', 'requestCode department purpose')
        .populate('reportedBy', 'name role')
        .populate('resolvedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      SecurityAlert.countDocuments(filter),
      SecurityAlert.countDocuments({
        organizationId: req.user.organizationId,
        status: 'OPEN',
      }),
    ]);

    return res.json({
      alerts,
      openCount,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function reportSuspiciousActivity(req, res, next) {
  try {
    const { title, description, severity = 'HIGH', gateName = 'Main Entrance Gate', visitorId } =
      req.body;

    const alert = await SecurityAlert.create({
      organizationId: req.user.organizationId,
      type: 'SUSPICIOUS_ACTIVITY',
      severity,
      title: title.trim(),
      description: description.trim(),
      visitorId: visitorId || undefined,
      reportedBy: req.user._id,
      gateName,
    });

    await notifyAdmins({
      organizationId: req.user.organizationId,
      type: 'SECURITY_ALERT',
      title: `Security Report: ${alert.title}`,
      message: `${req.user.name} reported suspicious activity at ${gateName}: ${alert.description}`,
      relatedAlertId: alert._id,
    });

    return res.status(201).json({
      message: 'Security incident reported and administrators notified.',
      alert,
    });
  } catch (err) {
    return next(err);
  }
}

export async function resolveAlert(req, res, next) {
  try {
    const alert = await SecurityAlert.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!alert) {
      return res.status(404).json({ message: 'Security alert not found.' });
    }

    if (alert.status === 'RESOLVED') {
      return res.status(400).json({ message: 'Alert is already resolved.' });
    }

    alert.status = 'RESOLVED';
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    alert.resolutionNotes = req.body.resolutionNotes || 'Verified and resolved by administrator.';
    await alert.save();

    return res.json({ message: 'Security alert marked as resolved.', alert });
  } catch (err) {
    return next(err);
  }
}
