import dayjs from 'dayjs';
import mongoose from 'mongoose';
import VisitRequest from '../models/VisitRequest.js';
import EntryLog from '../models/EntryLog.js';
import Visitor from '../models/Visitor.js';
import { buildCsv } from '../utils/csvExport.js';

async function buildHistoryQuery(req) {
  const { search, status, category, department, fromDate, toDate } = req.query;
  const filter = { organizationId: req.user.organizationId };

  if (req.user.role === 'HOST') {
    filter.hostId = req.user._id;
  }
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (department) filter.department = department;

  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) filter.createdAt.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (search) {
    const matchingVisitors = await Visitor.find({
      organizationId: req.user.organizationId,
      $or: [
        { fullName: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } },
        { visitorCode: { $regex: search, $options: 'i' } },
      ],
    }).select('_id');

    const ids = matchingVisitors.map((v) => v._id);
    filter.$or = [
      { requestCode: { $regex: search, $options: 'i' } },
      { purpose: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
      { visitorId: { $in: ids } },
    ];
  }

  return filter;
}

export async function getVisitorReport(req, res, next) {
  try {
    const { page = 1, limit = 15 } = req.query;
    const filter = await buildHistoryQuery(req);

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [visits, total] = await Promise.all([
      VisitRequest.find(filter)
        .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization')
        .populate('hostId', 'name department designation')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      VisitRequest.countDocuments(filter),
    ]);

    const visitIds = visits.map((v) => v._id);
    const logs = await EntryLog.find({ visitRequestId: { $in: visitIds } }).select(
      'visitRequestId entryTime exitTime durationMinutes gateName'
    );
    const logMap = new Map(logs.map((l) => [l.visitRequestId.toString(), l]));

    const records = visits.map((v) => {
      const log = logMap.get(v._id.toString());
      return {
        _id: v._id,
        requestCode: v.requestCode,
        visitorCode: v.visitorId?.visitorCode || '-',
        visitorName: v.visitorId?.fullName || 'Unknown',
        phone: v.visitorId?.mobile || '-',
        companyOrOrganization: v.visitorId?.companyOrOrganization || '-',
        department: v.department,
        category: v.category,
        purpose: v.purpose,
        hostName: v.hostId?.name || '-',
        status: v.status,
        expectedArrival: v.expectedArrival,
        expectedDeparture: v.expectedDeparture,
        entryTime: log?.entryTime || null,
        exitTime: log?.exitTime || null,
        durationMinutes: log?.durationMinutes || null,
        gateName: log?.gateName || v.gateName,
        createdAt: v.createdAt,
      };
    });

    return res.json({
      records,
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

export async function getAnalyticsReport(req, res, next) {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const thirtyDaysAgo = dayjs().subtract(29, 'day').startOf('day').toDate();

    const [statusBreakdown, departmentBreakdown, avgDurationAgg] = await Promise.all([
      VisitRequest.aggregate([
        { $match: { organizationId: orgId, createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      VisitRequest.aggregate([
        { $match: { organizationId: orgId, createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      EntryLog.aggregate([
        { $match: { organizationId: orgId, status: 'COMPLETED' } },
        { $group: { _id: null, avgMinutes: { $avg: '$durationMinutes' } } },
      ]),
    ]);

    return res.json({
      statusBreakdown,
      departmentBreakdown,
      averageVisitDurationMinutes: Math.round(avgDurationAgg[0]?.avgMinutes || 0),
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportVisitorsCsv(req, res, next) {
  try {
    const filter = await buildHistoryQuery(req);
    const visits = await VisitRequest.find(filter)
      .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization')
      .populate('hostId', 'name department')
      .sort({ createdAt: -1 })
      .limit(2000);

    const visitIds = visits.map((v) => v._id);
    const logs = await EntryLog.find({ visitRequestId: { $in: visitIds } });
    const logMap = new Map(logs.map((l) => [l.visitRequestId.toString(), l]));

    const rows = visits.map((v) => {
      const log = logMap.get(v._id.toString());
      return {
        requestCode: v.requestCode,
        visitorCode: v.visitorId?.visitorCode || '',
        name: v.visitorId?.fullName || '',
        phone: v.visitorId?.mobile || '',
        organization: v.visitorId?.companyOrOrganization || '',
        department: v.department,
        category: v.category,
        purpose: v.purpose,
        host: v.hostId?.name || '',
        entryTime: log?.entryTime ? dayjs(log.entryTime).format('YYYY-MM-DD HH:mm') : '',
        exitTime: log?.exitTime ? dayjs(log.exitTime).format('YYYY-MM-DD HH:mm') : '',
        status: v.status,
      };
    });

    const csv = buildCsv(
      [
        { label: 'Request ID', key: 'requestCode' },
        { label: 'Visitor ID', key: 'visitorCode' },
        { label: 'Name', key: 'name' },
        { label: 'Phone', key: 'phone' },
        { label: 'Visitor Organization', key: 'organization' },
        { label: 'Department', key: 'department' },
        { label: 'Category', key: 'category' },
        { label: 'Purpose', key: 'purpose' },
        { label: 'Host', key: 'host' },
        { label: 'Entry Time', key: 'entryTime' },
        { label: 'Exit Time', key: 'exitTime' },
        { label: 'Status', key: 'status' },
      ],
      rows
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="accessx-visitor-history-${dayjs().format('YYYYMMDD')}.csv"`
    );
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
}
