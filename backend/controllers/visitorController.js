import Visitor from '../models/Visitor.js';
import VisitRequest from '../models/VisitRequest.js';
import { generateVisitorCode } from '../utils/codeGenerator.js';

export async function listVisitors(req, res, next) {
  try {
    const { search, category, isBlocked, page = 1, limit = 15 } = req.query;
    const filter = { organizationId: req.user.organizationId };

    if (category) filter.defaultCategory = category;
    if (isBlocked !== undefined && isBlocked !== '') {
      filter.isBlocked = isBlocked === 'true';
    }
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } },
        { visitorCode: { $regex: search, $options: 'i' } },
        { companyOrOrganization: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [visitors, total] = await Promise.all([
      Visitor.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limitNum),
      Visitor.countDocuments(filter),
    ]);

    return res.json({
      visitors,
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

export async function getVisitorById(req, res, next) {
  try {
    const visitor = await Visitor.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!visitor) {
      return res.status(404).json({ message: 'Visitor not found.' });
    }

    const visits = await VisitRequest.find({
      visitorId: visitor._id,
      organizationId: req.user.organizationId,
    })
      .populate('hostId', 'name department designation')
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json({ visitor, visits });
  } catch (err) {
    return next(err);
  }
}

export async function createVisitor(req, res, next) {
  try {
    const { fullName, mobile, email, companyOrOrganization, defaultCategory, vehicleNumber } =
      req.body;
    const normalizedMobile = String(mobile).trim();

    const existing = await Visitor.findOne({
      organizationId: req.user.organizationId,
      mobile: normalizedMobile,
    });
    if (existing) {
      return res.status(409).json({
        message: 'A visitor profile with this mobile number already exists.',
        visitor: existing,
      });
    }

    const visitor = await Visitor.create({
      visitorCode: generateVisitorCode(),
      organizationId: req.user.organizationId,
      fullName,
      mobile: normalizedMobile,
      email: email || '',
      companyOrOrganization: companyOrOrganization || '',
      defaultCategory: defaultCategory || 'Guest',
      vehicleNumber: vehicleNumber || '',
    });

    return res.status(201).json({
      message: 'Visitor profile created.',
      visitor,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateVisitor(req, res, next) {
  try {
    const visitor = await Visitor.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!visitor) {
      return res.status(404).json({ message: 'Visitor not found.' });
    }

    const fields = [
      'fullName',
      'mobile',
      'email',
      'companyOrOrganization',
      'defaultCategory',
      'vehicleNumber',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) visitor[f] = req.body[f];
    }

    await visitor.save();
    return res.json({ message: 'Visitor updated.', visitor });
  } catch (err) {
    return next(err);
  }
}

export async function toggleBlockVisitor(req, res, next) {
  try {
    const visitor = await Visitor.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });
    if (!visitor) {
      return res.status(404).json({ message: 'Visitor not found.' });
    }

    const shouldBlock = req.body.isBlocked !== undefined ? Boolean(req.body.isBlocked) : !visitor.isBlocked;
    visitor.isBlocked = shouldBlock;
    visitor.blockedReason = shouldBlock ? req.body.reason || 'Restricted by administrator' : '';
    visitor.blockedBy = shouldBlock ? req.user._id : undefined;
    visitor.blockedAt = shouldBlock ? new Date() : undefined;

    await visitor.save();
    return res.json({
      message: shouldBlock ? 'Visitor added to blocklist.' : 'Visitor removed from blocklist.',
      visitor,
    });
  } catch (err) {
    return next(err);
  }
}
