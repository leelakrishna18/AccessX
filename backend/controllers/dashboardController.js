import dayjs from 'dayjs';
import mongoose from 'mongoose';
import VisitRequest from '../models/VisitRequest.js';
import EntryLog from '../models/EntryLog.js';
import SecurityAlert from '../models/SecurityAlert.js';
import { checkOverstayVisitors } from '../services/overstayService.js';

export async function getAdminDashboard(req, res, next) {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    await checkOverstayVisitors(orgId);

    const startOfToday = dayjs().startOf('day').toDate();
    const endOfToday = dayjs().endOf('day').toDate();
    const sevenDaysAgo = dayjs().subtract(6, 'day').startOf('day').toDate();

    const [
      totalVisitorsToday,
      currentlyInside,
      pendingApprovals,
      approvedVisitors,
      rejectedRequests,
      securityAlerts,
      recentVisitors,
      pendingApprovalsList,
      recentAlerts,
      categoryAgg,
      weeklyVisitsAgg,
      weeklyEntryAgg,
      weeklyExitAgg,
      hourlyTodayAgg,
      peakHoursAgg,
    ] = await Promise.all([
      VisitRequest.countDocuments({
        organizationId: orgId,
        createdAt: { $gte: startOfToday, $lte: endOfToday },
      }),
      EntryLog.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
      VisitRequest.countDocuments({ organizationId: orgId, status: 'PENDING' }),
      VisitRequest.countDocuments({ organizationId: orgId, status: 'APPROVED' }),
      VisitRequest.countDocuments({ organizationId: orgId, status: 'REJECTED' }),
      SecurityAlert.countDocuments({ organizationId: orgId, status: 'OPEN' }),
      VisitRequest.find({ organizationId: orgId })
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
        .populate('hostId', 'name department')
        .sort({ createdAt: -1 })
        .limit(6),
      VisitRequest.find({ organizationId: orgId, status: 'PENDING' })
        .populate('visitorId', 'visitorCode fullName mobile')
        .populate('hostId', 'name department')
        .sort({ createdAt: -1 })
        .limit(5),
      SecurityAlert.find({ organizationId: orgId })
        .populate('visitorId', 'fullName visitorCode')
        .sort({ createdAt: -1 })
        .limit(5),
      VisitRequest.aggregate([
        { $match: { organizationId: orgId } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      VisitRequest.aggregate([
        { $match: { organizationId: orgId, createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              status: '$status',
            },
            count: { $sum: 1 },
          },
        },
      ]),
      EntryLog.aggregate([
        { $match: { organizationId: orgId, entryTime: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$entryTime' } },
            entries: { $sum: 1 },
          },
        },
      ]),
      EntryLog.aggregate([
        {
          $match: {
            organizationId: orgId,
            status: 'COMPLETED',
            exitTime: { $gte: sevenDaysAgo },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$exitTime' } },
            exits: { $sum: 1 },
          },
        },
      ]),
      EntryLog.aggregate([
        {
          $match: {
            organizationId: orgId,
            entryTime: { $gte: startOfToday, $lte: endOfToday },
          },
        },
        {
          $group: {
            _id: { $hour: '$entryTime' },
            entries: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      EntryLog.aggregate([
        { $match: { organizationId: orgId } },
        {
          $group: {
            _id: { $hour: '$entryTime' },
            visits: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    // Build 7-day continuous series
    const weeklyStats = [];
    const entryExitTrends = [];
    const entryMap = new Map(weeklyEntryAgg.map((e) => [e._id, e.entries]));
    const exitMap = new Map(weeklyExitAgg.map((e) => [e._id, e.exits]));

    for (let i = 6; i >= 0; i -= 1) {
      const d = dayjs().subtract(i, 'day');
      const key = d.format('YYYY-MM-DD');
      const label = d.format('ddd');

      const dayVisits = weeklyVisitsAgg.filter((v) => v._id.day === key);
      const total = dayVisits.reduce((acc, cur) => acc + cur.count, 0);
      const approved = dayVisits
        .filter((v) => ['APPROVED', 'INSIDE', 'COMPLETED'].includes(v._id.status))
        .reduce((acc, cur) => acc + cur.count, 0);
      const rejected = dayVisits
        .filter((v) => v._id.status === 'REJECTED')
        .reduce((acc, cur) => acc + cur.count, 0);

      weeklyStats.push({ date: key, day: label, total, approved, rejected });
      entryExitTrends.push({
        date: key,
        day: label,
        entries: entryMap.get(key) || 0,
        exits: exitMap.get(key) || 0,
      });
    }

    // Daily hourly traffic (07:00 - 21:00)
    const todayMap = new Map(hourlyTodayAgg.map((h) => [h._id, h.entries]));
    const dailyTraffic = [];
    for (let hour = 7; hour <= 21; hour += 1) {
      dailyTraffic.push({
        hour: `${String(hour).padStart(2, '0')}:00`,
        visitors: todayMap.get(hour) || 0,
      });
    }

    // Peak visiting hours across all records
    const peakMap = new Map(peakHoursAgg.map((p) => [p._id, p.visits]));
    const peakVisitingHours = [];
    for (let hour = 8; hour <= 20; hour += 1) {
      peakVisitingHours.push({
        hour: `${String(hour).padStart(2, '0')}:00`,
        visits: peakMap.get(hour) || 0,
      });
    }

    const visitorCategories = categoryAgg.map((c) => ({
      name: c._id || 'Other',
      value: c.count,
    }));

    return res.json({
      summary: {
        totalVisitorsToday,
        currentlyInside,
        pendingApprovals,
        approvedVisitors,
        rejectedRequests,
        securityAlerts,
      },
      charts: {
        dailyTraffic,
        weeklyStats,
        visitorCategories,
        entryExitTrends,
        peakVisitingHours,
      },
      recentVisitors,
      pendingApprovalsList,
      recentAlerts,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getSecurityDashboard(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const startOfToday = dayjs().startOf('day').toDate();
    const endOfToday = dayjs().endOf('day').toDate();

    const [
      todayVisitorCount,
      currentlyInsideCount,
      expectedVisitorsCount,
      pendingRequestsCount,
      openAlertsCount,
      insideVisitors,
      expectedVisitors,
      pendingRequests,
      recentEntries,
      recentExits,
    ] = await Promise.all([
      EntryLog.countDocuments({
        organizationId: orgId,
        entryTime: { $gte: startOfToday, $lte: endOfToday },
      }),
      EntryLog.countDocuments({ organizationId: orgId, status: 'ACTIVE' }),
      VisitRequest.countDocuments({ organizationId: orgId, status: 'APPROVED' }),
      VisitRequest.countDocuments({ organizationId: orgId, status: 'PENDING' }),
      SecurityAlert.countDocuments({ organizationId: orgId, status: 'OPEN' }),
      EntryLog.find({ organizationId: orgId, status: 'ACTIVE' })
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
        .populate({
          path: 'visitRequestId',
          select: 'requestCode department category purpose expectedDeparture hostId',
          populate: { path: 'hostId', select: 'name department' },
        })
        .populate('entryGuardId', 'name')
        .sort({ entryTime: -1 }),
      VisitRequest.find({ organizationId: orgId, status: 'APPROVED' })
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
        .populate('hostId', 'name department')
        .sort({ expectedArrival: 1 })
        .limit(15),
      VisitRequest.find({ organizationId: orgId, status: 'PENDING' })
        .populate('visitorId', 'visitorCode fullName mobile')
        .populate('hostId', 'name department')
        .sort({ createdAt: -1 })
        .limit(10),
      EntryLog.find({ organizationId: orgId })
        .populate('visitorId', 'visitorCode fullName mobile')
        .populate('entryGuardId', 'name')
        .sort({ entryTime: -1 })
        .limit(8),
      EntryLog.find({ organizationId: orgId, status: 'COMPLETED' })
        .populate('visitorId', 'visitorCode fullName mobile')
        .populate('exitGuardId', 'name')
        .sort({ exitTime: -1 })
        .limit(8),
    ]);

    return res.json({
      summary: {
        todayVisitorCount,
        currentlyInsideCount,
        expectedVisitorsCount,
        pendingRequestsCount,
        openAlertsCount,
      },
      insideVisitors,
      expectedVisitors,
      pendingRequests,
      recentEntries,
      recentExits,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getHostDashboard(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const hostId = req.user._id;
    const startOfToday = dayjs().startOf('day').toDate();
    const endOfToday = dayjs().endOf('day').toDate();

    const [
      pendingCount,
      approvedCount,
      expectedTodayCount,
      completedCount,
      insideCount,
      pendingRequests,
      approvedVisitors,
      expectedToday,
      completedVisits,
    ] = await Promise.all([
      VisitRequest.countDocuments({ organizationId: orgId, hostId, status: 'PENDING' }),
      VisitRequest.countDocuments({ organizationId: orgId, hostId, status: 'APPROVED' }),
      VisitRequest.countDocuments({
        organizationId: orgId,
        hostId,
        status: { $in: ['APPROVED', 'INSIDE'] },
        expectedArrival: { $gte: startOfToday, $lte: endOfToday },
      }),
      VisitRequest.countDocuments({ organizationId: orgId, hostId, status: 'COMPLETED' }),
      VisitRequest.countDocuments({ organizationId: orgId, hostId, status: 'INSIDE' }),
      VisitRequest.find({ organizationId: orgId, hostId, status: 'PENDING' })
        .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization')
        .sort({ createdAt: -1 }),
      VisitRequest.find({
        organizationId: orgId,
        hostId,
        status: { $in: ['APPROVED', 'INSIDE'] },
      })
        .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization')
        .sort({ expectedArrival: 1 }),
      VisitRequest.find({
        organizationId: orgId,
        hostId,
        status: { $in: ['APPROVED', 'INSIDE'] },
        expectedArrival: { $gte: startOfToday, $lte: endOfToday },
      })
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
        .sort({ expectedArrival: 1 }),
      VisitRequest.find({ organizationId: orgId, hostId, status: 'COMPLETED' })
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
        .sort({ updatedAt: -1 })
        .limit(20),
    ]);

    return res.json({
      summary: {
        pendingCount,
        approvedCount,
        expectedTodayCount,
        completedCount,
        insideCount,
      },
      pendingRequests,
      approvedVisitors,
      expectedToday,
      completedVisits,
    });
  } catch (err) {
    return next(err);
  }
}
