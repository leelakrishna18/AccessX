import VisitRequest from '../models/VisitRequest.js';
import SecurityAlert from '../models/SecurityAlert.js';
import { notifyAdmins } from './notificationService.js';

/**
 * Checks for visitors still INSIDE past their expectedDeparture time and raises
 * an OVERSTAY_VISITOR alert + admin notification if one is not already open.
 */
export async function checkOverstayVisitors(organizationId) {
  const now = new Date();
  const overstayVisits = await VisitRequest.find({
    organizationId,
    status: 'INSIDE',
    expectedDeparture: { $lt: now },
  })
    .populate('visitorId', 'fullName mobile visitorCode')
    .populate('hostId', 'name department');

  if (!overstayVisits.length) return [];

  const createdAlerts = [];
  for (const visit of overstayVisits) {
    const existingOpen = await SecurityAlert.findOne({
      organizationId,
      visitRequestId: visit._id,
      type: 'OVERSTAY_VISITOR',
      status: 'OPEN',
    });

    if (!existingOpen) {
      const minutesOver = Math.max(
        1,
        Math.round((now.getTime() - new Date(visit.expectedDeparture).getTime()) / 60000)
      );
      const visitorName = visit.visitorId?.fullName || 'Visitor';
      const alert = await SecurityAlert.create({
        organizationId,
        type: 'OVERSTAY_VISITOR',
        severity: minutesOver > 120 ? 'HIGH' : 'MEDIUM',
        title: `Visitor Overstay: ${visitorName}`,
        description: `${visitorName} (${visit.visitorId?.visitorCode || ''}) exceeded expected departure by ${minutesOver} min (Host: ${visit.hostId?.name || 'N/A'}).`,
        visitorId: visit.visitorId?._id,
        visitRequestId: visit._id,
        gateName: visit.gateName,
      });

      await notifyAdmins({
        organizationId,
        type: 'OVERSTAY_WARNING',
        title: 'Overstay Visitor Alert',
        message: `${visitorName} has remained inside beyond expected departure (${minutesOver} min over).`,
        relatedVisitId: visit._id,
        relatedAlertId: alert._id,
      });

      createdAlerts.push(alert);
    }
  }

  return createdAlerts;
}
