import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Visitor from '../models/Visitor.js';
import VisitRequest from '../models/VisitRequest.js';
import AccessPass from '../models/AccessPass.js';
import SecurityAlert from '../models/SecurityAlert.js';
import env from '../config/env.js';
import { generateRequestCode, generateVisitorCode } from '../utils/codeGenerator.js';
import { generateClaimSecret, sha256 } from '../utils/tokenUtils.js';
import { buildPassPayload, issuePassForVisit } from '../services/passService.js';
import { createNotification, notifyAdmins } from '../services/notificationService.js';
import { isAdminRole } from '../middleware/auth.js';

async function upsertVisitorProfile({
  organizationId,
  fullName,
  mobile,
  email,
  companyOrOrganization,
  category,
  vehicleNumber,
}) {
  const normalizedMobile = String(mobile).trim();
  let visitor = await Visitor.findOne({ organizationId, mobile: normalizedMobile });

  if (!visitor) {
    visitor = await Visitor.create({
      visitorCode: generateVisitorCode(),
      organizationId,
      fullName: fullName.trim(),
      mobile: normalizedMobile,
      email: email ? email.trim().toLowerCase() : '',
      companyOrOrganization: companyOrOrganization ? companyOrOrganization.trim() : '',
      defaultCategory: category || 'Guest',
      vehicleNumber: vehicleNumber ? vehicleNumber.trim().toUpperCase() : '',
    });
  } else {
    visitor.fullName = fullName.trim();
    if (email) visitor.email = email.trim().toLowerCase();
    if (companyOrOrganization !== undefined) {
      visitor.companyOrOrganization = companyOrOrganization.trim();
    }
    if (category) visitor.defaultCategory = category;
    if (vehicleNumber !== undefined) {
      visitor.vehicleNumber = vehicleNumber.trim().toUpperCase();
    }
    await visitor.save();
  }

  return visitor;
}

export async function publicSubmitVisitRequest(req, res, next) {
  try {
    const {
      organizationSlug,
      fullName,
      mobile,
      email,
      companyOrOrganization,
      category,
      vehicleNumber,
      hostId,
      department,
      purpose,
      expectedArrival,
      expectedDeparture,
      privacyConsentAccepted,
    } = req.body;

    if (!privacyConsentAccepted) {
      return res.status(400).json({
        message: 'You must accept the visitor privacy notice before submitting.',
      });
    }

    const slug = (organizationSlug || env.defaultOrgSlug).toLowerCase();
    let org = await Organization.findOne({ slug, isActive: true });
    if (!org) {
      org = await Organization.findOne({ isActive: true }).sort({ createdAt: 1 });
    }
    if (!org) {
      return res.status(404).json({ message: 'Target organization not found.' });
    }

    const host = await User.findOne({
      _id: hostId,
      organizationId: org._id,
      isActive: true,
    });
    if (!host) {
      return res.status(400).json({ message: 'Selected host/person to meet is invalid.' });
    }

    const visitor = await upsertVisitorProfile({
      organizationId: org._id,
      fullName,
      mobile,
      email,
      companyOrOrganization,
      category,
      vehicleNumber,
    });

    if (visitor.isBlocked) {
      const alert = await SecurityAlert.create({
        organizationId: org._id,
        type: 'BLOCKED_VISITOR_ATTEMPT',
        severity: 'CRITICAL',
        title: `Blocked Visitor Registration Attempt: ${visitor.fullName}`,
        description: `Blocked visitor ${visitor.fullName} (${visitor.mobile}) attempted to submit a public entrance request.`,
        visitorId: visitor._id,
      });

      await notifyAdmins({
        organizationId: org._id,
        type: 'SECURITY_ALERT',
        title: alert.title,
        message: alert.description,
        relatedAlertId: alert._id,
      });

      return res.status(403).json({
        message:
          'Unable to process your request automatically. Please contact the main security reception desk.',
      });
    }

    // Duplicate active request prevention for same mobile + host in last 2 hours
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const duplicate = await VisitRequest.findOne({
      organizationId: org._id,
      visitorId: visitor._id,
      hostId: host._id,
      status: { $in: ['PENDING', 'APPROVED', 'INSIDE'] },
      createdAt: { $gte: twoHoursAgo },
    });

    if (duplicate) {
      return res.status(409).json({
        message: `An active visit request (${duplicate.requestCode}) already exists for this host.`,
        existingRequestCode: duplicate.requestCode,
        status: duplicate.status,
      });
    }

    const arrivalDate = expectedArrival ? new Date(expectedArrival) : new Date();
    const defaultMinutes = org.defaultPassValidityMinutes || 240;
    const departureDate = expectedDeparture
      ? new Date(expectedDeparture)
      : new Date(arrivalDate.getTime() + defaultMinutes * 60 * 1000);

    if (departureDate <= arrivalDate) {
      return res.status(400).json({
        message: 'Expected departure must be after expected arrival.',
      });
    }

    const { raw: claimSecret, hash: claimTokenHash } = generateClaimSecret();

    const visitRequest = await VisitRequest.create({
      requestCode: generateRequestCode(),
      organizationId: org._id,
      visitorId: visitor._id,
      hostId: host._id,
      department: department || host.department || 'General',
      category: category || 'Guest',
      purpose: purpose.trim(),
      vehicleNumber: vehicleNumber ? vehicleNumber.trim().toUpperCase() : '',
      expectedArrival: arrivalDate,
      expectedDeparture: departureDate,
      status: 'PENDING',
      source: 'PUBLIC_QR',
      privacyConsentAccepted: true,
      privacyConsentAt: new Date(),
      claimTokenHash,
      gateName: org.gates?.[0]?.name || 'Main Entrance Gate',
    });

    // Notify host of the incoming visitor request
    await createNotification({
      organizationId: org._id,
      recipientId: host._id,
      recipientRole: host.role,
      type: 'NEW_VISIT_REQUEST',
      title: `New Visit Request: ${visitor.fullName}`,
      message: `${visitor.fullName} (${visitRequest.category}) wants to meet you regarding: ${visitRequest.purpose}`,
      relatedVisitId: visitRequest._id,
    });

    return res.status(201).json({
      message: 'Visit request submitted. Waiting for approval.',
      request: {
        _id: visitRequest._id,
        requestCode: visitRequest.requestCode,
        status: visitRequest.status,
        expectedArrival: visitRequest.expectedArrival,
        expectedDeparture: visitRequest.expectedDeparture,
        department: visitRequest.department,
        purpose: visitRequest.purpose,
        organizationName: org.name,
        hostName: host.name,
      },
      claimSecret,
    });
  } catch (err) {
    return next(err);
  }
}

export async function publicGetVisitStatus(req, res, next) {
  try {
    const requestCode = String(req.params.requestCode || '').trim().toUpperCase();
    const { mobile, claimSecret } = req.query;

    const visit = await VisitRequest.findOne({ requestCode })
      .select('+claimTokenHash')
      .populate('visitorId', 'visitorCode fullName mobile companyOrOrganization defaultCategory')
      .populate('hostId', 'name department designation')
      .populate('organizationId', 'name slug type address');

    if (!visit) {
      return res.status(404).json({ message: 'Visit request not found.' });
    }

    const mobileMatches =
      mobile && String(mobile).trim() === String(visit.visitorId?.mobile || '').trim();
    const claimMatches =
      claimSecret && visit.claimTokenHash && sha256(claimSecret) === visit.claimTokenHash;

    if (!mobileMatches && !claimMatches) {
      return res.status(403).json({
        message: 'Provide the registered mobile number or claim token to view this request.',
      });
    }

    let passPayload = null;
    if (['APPROVED', 'INSIDE', 'COMPLETED'].includes(visit.status)) {
      const pass = await AccessPass.findOne({ visitRequestId: visit._id });
      if (pass) {
        passPayload = await buildPassPayload(pass, true);
      }
    }

    return res.json({
      visit: {
        _id: visit._id,
        requestCode: visit.requestCode,
        status: visit.status,
        department: visit.department,
        category: visit.category,
        purpose: visit.purpose,
        expectedArrival: visit.expectedArrival,
        expectedDeparture: visit.expectedDeparture,
        rejectionReason: visit.rejectionReason,
        createdAt: visit.createdAt,
        visitor: visit.visitorId,
        host: visit.hostId,
        organization: visit.organizationId,
      },
      pass: passPayload,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listVisits(req, res, next) {
  try {
    const { status, category, department, search, fromDate, toDate, page = 1, limit = 15 } =
      req.query;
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

      const visitorIds = matchingVisitors.map((v) => v._id);
      filter.$or = [
        { requestCode: { $regex: search, $options: 'i' } },
        { purpose: { $regex: search, $options: 'i' } },
        { visitorId: { $in: visitorIds } },
      ];
    }

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [visits, total] = await Promise.all([
      VisitRequest.find(filter)
        .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization isBlocked')
        .populate('hostId', 'name department designation email')
        .populate('reviewedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      VisitRequest.countDocuments(filter),
    ]);

    const visitIds = visits.map((v) => v._id);
    const passes = await AccessPass.find({ visitRequestId: { $in: visitIds } }).select(
      'visitRequestId passCode validFrom validUntil usedForEntry isRevoked'
    );
    const passMap = new Map(passes.map((p) => [p.visitRequestId.toString(), p]));

    const enriched = visits.map((v) => {
      const obj = v.toObject();
      obj.pass = passMap.get(v._id.toString()) || null;
      return obj;
    });

    return res.json({
      visits: enriched,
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

export async function getPendingVisits(req, res, next) {
  try {
    const filter = {
      organizationId: req.user.organizationId,
      status: 'PENDING',
    };
    if (req.user.role === 'HOST') {
      filter.hostId = req.user._id;
    }

    const visits = await VisitRequest.find(filter)
      .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization isBlocked')
      .populate('hostId', 'name department designation')
      .sort({ createdAt: -1 });

    return res.json({ visits });
  } catch (err) {
    return next(err);
  }
}

export async function createVisitByStaff(req, res, next) {
  try {
    const {
      fullName,
      mobile,
      email,
      companyOrOrganization,
      category,
      vehicleNumber,
      hostId,
      department,
      purpose,
      expectedArrival,
      expectedDeparture,
      preApprove = false,
    } = req.body;

    const org = await Organization.findById(req.user.organizationId);
    const targetHostId = req.user.role === 'HOST' ? req.user._id : hostId || req.user._id;
    const host = await User.findOne({
      _id: targetHostId,
      organizationId: req.user.organizationId,
    });
    if (!host) {
      return res.status(400).json({ message: 'Selected host was not found in this organization.' });
    }

    const visitor = await upsertVisitorProfile({
      organizationId: req.user.organizationId,
      fullName,
      mobile,
      email,
      companyOrOrganization,
      category,
      vehicleNumber,
    });

    if (visitor.isBlocked) {
      return res.status(403).json({
        message: `Cannot create visit: ${visitor.fullName} is blocked (${visitor.blockedReason || 'Security restriction'}).`,
      });
    }

    const arrivalDate = expectedArrival ? new Date(expectedArrival) : new Date();
    const defaultMinutes = org?.defaultPassValidityMinutes || 240;
    const departureDate = expectedDeparture
      ? new Date(expectedDeparture)
      : new Date(arrivalDate.getTime() + defaultMinutes * 60 * 1000);

    if (departureDate <= arrivalDate) {
      return res.status(400).json({
        message: 'Expected departure must be after expected arrival.',
      });
    }

    const shouldApprove = Boolean(preApprove) && (req.user.role === 'HOST' || isAdminRole(req.user.role));

    const visitRequest = await VisitRequest.create({
      requestCode: generateRequestCode(),
      organizationId: req.user.organizationId,
      visitorId: visitor._id,
      hostId: host._id,
      department: department || host.department || 'General',
      category: category || 'Guest',
      purpose: purpose.trim(),
      vehicleNumber: vehicleNumber ? vehicleNumber.trim().toUpperCase() : '',
      expectedArrival: arrivalDate,
      expectedDeparture: departureDate,
      status: shouldApprove ? 'APPROVED' : 'PENDING',
      source: req.user.role === 'HOST' ? 'HOST_INVITE' : 'ADMIN_ENTRY',
      reviewedBy: shouldApprove ? req.user._id : undefined,
      reviewedAt: shouldApprove ? new Date() : undefined,
      gateName: org?.gates?.[0]?.name || 'Main Entrance Gate',
    });

    let passPayload = null;
    if (shouldApprove) {
      const { pass } = await issuePassForVisit({
        visitRequest,
        issuedByUserId: req.user._id,
      });
      passPayload = await buildPassPayload(pass, true);
    } else if (host._id.toString() !== req.user._id.toString()) {
      await createNotification({
        organizationId: req.user.organizationId,
        recipientId: host._id,
        recipientRole: host.role,
        type: 'NEW_VISIT_REQUEST',
        title: `New Visit Request: ${visitor.fullName}`,
        message: `${visitor.fullName} was registered at the desk to meet you.`,
        relatedVisitId: visitRequest._id,
      });
    }

    return res.status(201).json({
      message: shouldApprove
        ? 'Pre-approved visitor invitation and QR pass created.'
        : 'Visitor request created and sent for approval.',
      visit: visitRequest,
      pass: passPayload,
    });
  } catch (err) {
    return next(err);
  }
}

export async function approveVisit(req, res, next) {
  try {
    const visit = await VisitRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    }).populate('visitorId');

    if (!visit) {
      return res.status(404).json({ message: 'Visit request not found.' });
    }

    // Host can only approve requests addressed to them
    if (
      req.user.role === 'HOST' &&
      visit.hostId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'Forbidden. You can only approve visitor requests addressed to you.',
      });
    }

    if (visit.status !== 'PENDING') {
      return res.status(400).json({
        message: `Cannot approve request with current status ${visit.status}.`,
      });
    }

    if (visit.visitorId?.isBlocked) {
      return res.status(403).json({
        message: 'Cannot approve: visitor is currently on the security blocklist.',
      });
    }

    // Optional validity override from approver
    if (req.body.validUntil) {
      visit.expectedDeparture = new Date(req.body.validUntil);
    }

    visit.status = 'APPROVED';
    visit.reviewedBy = req.user._id;
    visit.reviewedAt = new Date();
    await visit.save();

    const { pass } = await issuePassForVisit({
      visitRequest: visit,
      issuedByUserId: req.user._id,
    });
    const passPayload = await buildPassPayload(pass, true);

    return res.json({
      message: 'Visitor request approved and QR pass generated.',
      visit,
      pass: passPayload,
    });
  } catch (err) {
    return next(err);
  }
}

export async function rejectVisit(req, res, next) {
  try {
    const visit = await VisitRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    }).populate('visitorId');

    if (!visit) {
      return res.status(404).json({ message: 'Visit request not found.' });
    }

    if (
      req.user.role === 'HOST' &&
      visit.hostId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'Forbidden. You can only reject visitor requests addressed to you.',
      });
    }

    if (visit.status !== 'PENDING') {
      return res.status(400).json({
        message: `Cannot reject request with current status ${visit.status}.`,
      });
    }

    visit.status = 'REJECTED';
    visit.reviewedBy = req.user._id;
    visit.reviewedAt = new Date();
    visit.rejectionReason = req.body.reason || 'Request declined by host/administrator.';
    await visit.save();

    if (visit.hostId && visit.hostId.toString() !== req.user._id.toString()) {
      await createNotification({
        organizationId: req.user.organizationId,
        recipientId: visit.hostId,
        recipientRole: 'HOST',
        type: 'VISITOR_REJECTED',
        title: `Visit Request Rejected: ${visit.visitorId?.fullName || 'Visitor'}`,
        message: `Request ${visit.requestCode} was rejected (${visit.rejectionReason}).`,
        relatedVisitId: visit._id,
      });
    }

    return res.json({
      message: 'Visit request rejected.',
      visit,
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelVisit(req, res, next) {
  try {
    const visit = await VisitRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!visit) {
      return res.status(404).json({ message: 'Visit request not found.' });
    }

    if (
      req.user.role === 'HOST' &&
      visit.hostId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Forbidden. You can only cancel your own visits.' });
    }

    if (!['PENDING', 'APPROVED'].includes(visit.status)) {
      return res.status(400).json({
        message: `Cannot cancel visit in ${visit.status} status.`,
      });
    }

    visit.status = 'CANCELLED';
    await visit.save();

    await AccessPass.updateOne(
      { visitRequestId: visit._id, isRevoked: false },
      {
        $set: {
          isRevoked: true,
          revokedBy: req.user._id,
          revokedAt: new Date(),
          revokeReason: 'Visit cancelled',
        },
      }
    );

    return res.json({ message: 'Visit cancelled.', visit });
  } catch (err) {
    return next(err);
  }
}

export async function getVisitById(req, res, next) {
  try {
    const visit = await VisitRequest.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    })
      .populate('visitorId')
      .populate('hostId', 'name department designation email phone')
      .populate('reviewedBy', 'name role');

    if (!visit) {
      return res.status(404).json({ message: 'Visit request not found.' });
    }

    if (
      req.user.role === 'HOST' &&
      visit.hostId?._id?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const passDoc = await AccessPass.findOne({ visitRequestId: visit._id });
    const pass = passDoc ? await buildPassPayload(passDoc, true) : null;

    return res.json({ visit, pass });
  } catch (err) {
    return next(err);
  }
}
