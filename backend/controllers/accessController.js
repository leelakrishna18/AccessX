import EntryLog from '../models/EntryLog.js';
import VisitRequest from '../models/VisitRequest.js';
import { validateAndProcessQrScan } from '../services/passService.js';

export async function recordEntry(req, res, next) {
  try {
    const { token, gateName = 'Main Entrance Gate' } = req.body;
    const result = await validateAndProcessQrScan({
      rawToken: token,
      guardUser: req.user,
      gateName,
      checkIn: true,
    });

    if (!result.valid) {
      return res.status(400).json(result);
    }

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function recordExit(req, res, next) {
  try {
    const { entryLogId, visitRequestId, notes = '' } = req.body;
    const now = new Date();

    const query = {
      organizationId: req.user.organizationId,
      status: 'ACTIVE',
    };
    if (entryLogId) query._id = entryLogId;
    else if (visitRequestId) query.visitRequestId = visitRequestId;
    else {
      return res.status(400).json({ message: 'entryLogId or visitRequestId is required.' });
    }

    // Atomic exit update prevents double-exit race conditions
    const existing = await EntryLog.findOne(query);
    if (!existing) {
      return res.status(400).json({
        message: 'No active entry record found for this visitor. Exit without active entry is not allowed.',
      });
    }

    const durationMinutes = Math.max(
      1,
      Math.round((now.getTime() - new Date(existing.entryTime).getTime()) / 60000)
    );

    const updatedLog = await EntryLog.findOneAndUpdate(
      { _id: existing._id, status: 'ACTIVE' },
      {
        $set: {
          status: 'COMPLETED',
          exitTime: now,
          exitGuardId: req.user._id,
          durationMinutes,
          notes,
        },
      },
      { new: true }
    )
      .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization')
      .populate('entryGuardId', 'name')
      .populate('exitGuardId', 'name');

    if (!updatedLog) {
      return res.status(409).json({ message: 'Visitor exit has already been recorded.' });
    }

    await VisitRequest.findByIdAndUpdate(existing.visitRequestId, {
      status: 'COMPLETED',
    });

    return res.json({
      message: 'Visitor exit recorded successfully.',
      entryLog: updatedLog,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getActiveEntries(req, res, next) {
  try {
    const active = await EntryLog.find({
      organizationId: req.user.organizationId,
      status: 'ACTIVE',
    })
      .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization defaultCategory')
      .populate({
        path: 'visitRequestId',
        select: 'requestCode department category purpose expectedDeparture hostId',
        populate: { path: 'hostId', select: 'name department' },
      })
      .populate('entryGuardId', 'name')
      .sort({ entryTime: -1 });

    return res.json({ activeEntries: active });
  } catch (err) {
    return next(err);
  }
}

export async function getEntryHistory(req, res, next) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { organizationId: req.user.organizationId };
    if (status) filter.status = status;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      EntryLog.find(filter)
        .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization defaultCategory')
        .populate({
          path: 'visitRequestId',
          select: 'requestCode department category purpose status hostId',
          populate: { path: 'hostId', select: 'name department' },
        })
        .populate('entryGuardId', 'name')
        .populate('exitGuardId', 'name')
        .sort({ entryTime: -1 })
        .skip(skip)
        .limit(limitNum),
      EntryLog.countDocuments(filter),
    ]);

    return res.json({
      history: logs,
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
