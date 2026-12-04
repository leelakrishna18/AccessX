import QRCode from 'qrcode';
import AccessPass from '../models/AccessPass.js';
import VisitRequest from '../models/VisitRequest.js';
import Visitor from '../models/Visitor.js';
import EntryLog from '../models/EntryLog.js';
import SecurityAlert from '../models/SecurityAlert.js';
import Organization from '../models/Organization.js';
import { generatePassCode } from '../utils/codeGenerator.js';
import { deriveOpaqueQrToken, generateNonce, sha256 } from '../utils/tokenUtils.js';
import { createNotification, notifyAdmins } from './notificationService.js';

export async function renderQrDataUrl(rawToken) {
  return QRCode.toDataURL(rawToken, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0B1528',
      light: '#FFFFFF',
    },
  });
}

export async function issuePassForVisit({ visitRequest, issuedByUserId }) {
  const existingPass = await AccessPass.findOne({ visitRequestId: visitRequest._id }).select(
    '+tokenHash +tokenNonce'
  );
  if (existingPass && !existingPass.isRevoked) {
    const rawToken = deriveOpaqueQrToken({
      passCode: existingPass.passCode,
      organizationId: existingPass.organizationId,
      tokenNonce: existingPass.tokenNonce,
    });
    const qrCodeDataUrl = await renderQrDataUrl(rawToken);
    return { pass: existingPass, rawToken, qrCodeDataUrl };
  }

  const org = await Organization.findById(visitRequest.organizationId);
  const validityMinutes = org?.defaultPassValidityMinutes || 240;

  const now = new Date();
  const expectedArrival = new Date(visitRequest.expectedArrival || now);
  // Allow check-in 30 minutes before expected arrival, or immediately if expectedArrival is already near/past
  const thirtyMinBeforeArrival = new Date(expectedArrival.getTime() - 30 * 60 * 1000);
  const validFrom = thirtyMinBeforeArrival < now ? now : thirtyMinBeforeArrival;

  const expectedDeparture = visitRequest.expectedDeparture
    ? new Date(visitRequest.expectedDeparture)
    : new Date(validFrom.getTime() + validityMinutes * 60 * 1000);
  const validUntil =
    expectedDeparture > validFrom
      ? expectedDeparture
      : new Date(validFrom.getTime() + validityMinutes * 60 * 1000);

  const passCode = generatePassCode();
  const tokenNonce = generateNonce(24);
  const rawToken = deriveOpaqueQrToken({
    passCode,
    organizationId: visitRequest.organizationId,
    tokenNonce,
  });
  const tokenHash = sha256(rawToken);

  const pass = await AccessPass.create({
    passCode,
    visitRequestId: visitRequest._id,
    visitorId: visitRequest.visitorId,
    organizationId: visitRequest.organizationId,
    issuedBy: issuedByUserId,
    tokenHash,
    tokenNonce,
    validFrom,
    validUntil,
  });

  const qrCodeDataUrl = await renderQrDataUrl(rawToken);
  return { pass, rawToken, qrCodeDataUrl };
}

export async function buildPassPayload(passDoc, includeToken = true) {
  const pass = await AccessPass.findById(passDoc._id)
    .select('+tokenNonce +tokenHash')
    .populate({
      path: 'visitRequestId',
      populate: [
        { path: 'hostId', select: 'name department designation email phone' },
        { path: 'organizationId', select: 'name slug type address' },
      ],
    })
    .populate('visitorId', 'visitorCode fullName mobile email companyOrOrganization defaultCategory');

  if (!pass) return null;

  let qrCodeDataUrl = null;
  let rawToken = null;
  if (includeToken && !pass.isRevoked) {
    rawToken = deriveOpaqueQrToken({
      passCode: pass.passCode,
      organizationId: pass.organizationId,
      tokenNonce: pass.tokenNonce,
    });
    qrCodeDataUrl = await renderQrDataUrl(rawToken);
  }

  const now = new Date();
  let passStatus = 'ACTIVE';
  if (pass.isRevoked) passStatus = 'REVOKED';
  else if (pass.visitRequestId?.status === 'INSIDE') passStatus = 'INSIDE';
  else if (pass.visitRequestId?.status === 'COMPLETED') passStatus = 'COMPLETED';
  else if (pass.usedForEntry) passStatus = 'USED';
  else if (now > new Date(pass.validUntil)) passStatus = 'EXPIRED';

  return {
    _id: pass._id,
    passCode: pass.passCode,
    passStatus,
    validFrom: pass.validFrom,
    validUntil: pass.validUntil,
    usedForEntry: pass.usedForEntry,
    usedAt: pass.usedAt,
    isRevoked: pass.isRevoked,
    revokeReason: pass.revokeReason,
    qrCodeDataUrl,
    // rawToken is returned only to authorized viewer / visitor pass screen for scanning/testing; never stored in DB
    token: rawToken,
    visitor: pass.visitorId,
    visitRequest: pass.visitRequestId
      ? {
          _id: pass.visitRequestId._id,
          requestCode: pass.visitRequestId.requestCode,
          department: pass.visitRequestId.department,
          category: pass.visitRequestId.category,
          purpose: pass.visitRequestId.purpose,
          vehicleNumber: pass.visitRequestId.vehicleNumber,
          status: pass.visitRequestId.status,
          expectedArrival: pass.visitRequestId.expectedArrival,
          expectedDeparture: pass.visitRequestId.expectedDeparture,
          gateName: pass.visitRequestId.gateName,
          host: pass.visitRequestId.hostId,
          organization: pass.visitRequestId.organizationId,
        }
      : null,
  };
}

async function createAlertAndNotify({
  organizationId,
  type,
  severity,
  title,
  description,
  visitorId,
  visitRequestId,
  accessPassId,
  reportedBy,
  gateName,
}) {
  const alert = await SecurityAlert.create({
    organizationId,
    type,
    severity,
    title,
    description,
    visitorId,
    visitRequestId,
    accessPassId,
    reportedBy,
    gateName,
  });

  if (['HIGH', 'CRITICAL'].includes(severity)) {
    await notifyAdmins({
      organizationId,
      type: 'SECURITY_ALERT',
      title,
      message: description,
      relatedVisitId: visitRequestId,
      relatedAlertId: alert._id,
    });
  }

  return alert;
}

async function incrementFailedScan(pass, organizationId, reportedBy, gateName) {
  if (!pass) return;
  const updated = await AccessPass.findByIdAndUpdate(
    pass._id,
    { $inc: { failedScanCount: 1 } },
    { new: true }
  );
  if (updated && updated.failedScanCount >= 3) {
    const existingRepeated = await SecurityAlert.findOne({
      accessPassId: pass._id,
      type: 'REPEATED_FAILED_SCANS',
      status: 'OPEN',
    });
    if (!existingRepeated) {
      await createAlertAndNotify({
        organizationId,
        type: 'REPEATED_FAILED_SCANS',
        severity: 'CRITICAL',
        title: `Repeated Failed Scans (${updated.passCode})`,
        description: `Pass ${updated.passCode} has accumulated ${updated.failedScanCount} failed validation attempts at ${gateName}.`,
        visitorId: pass.visitorId,
        visitRequestId: pass.visitRequestId,
        accessPassId: pass._id,
        reportedBy,
        gateName,
      });
    }
  }
}

export async function validateAndProcessQrScan({
  rawToken,
  guardUser,
  gateName = 'Main Entrance Gate',
  checkIn = false,
}) {
  const cleanToken = String(rawToken || '').trim();
  const guardOrgId = guardUser.organizationId;

  if (!cleanToken) {
    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: 'Empty or unreadable QR pass token.',
    };
  }

  const tokenHash = sha256(cleanToken);
  const pass = await AccessPass.findOne({ tokenHash })
    .select('+tokenHash')
    .populate('visitorId')
    .populate({
      path: 'visitRequestId',
      populate: { path: 'hostId', select: 'name department designation phone' },
    });

  if (!pass) {
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'INVALID_QR_SCAN',
      severity: 'MEDIUM',
      title: 'Invalid QR Pass Scanned',
      description: `An unrecognized QR token was presented at ${gateName} (scanned by ${guardUser.name}).`,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: 'Invalid or unrecognized QR access pass.',
    };
  }

  // Organization isolation check
  if (pass.organizationId.toString() !== guardOrgId.toString()) {
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'WRONG_ORG_SCAN',
      severity: 'HIGH',
      title: 'Cross-Organization Pass Attempt',
      description: `Pass ${pass.passCode} belonging to another organization was scanned at ${gateName}.`,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: 'Pass does not belong to this organization.',
    };
  }

  const visitor = pass.visitorId;
  const visitRequest = pass.visitRequestId;

  if (!visitor || !visitRequest) {
    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: 'Pass metadata is incomplete or missing.',
    };
  }

  // Blocked visitor check
  if (visitor.isBlocked) {
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'BLOCKED_VISITOR_ATTEMPT',
      severity: 'CRITICAL',
      title: `Blocked Visitor Entry Attempt: ${visitor.fullName}`,
      description: `Blocked visitor ${visitor.fullName} (${visitor.visitorCode}) attempted gate entry with pass ${pass.passCode}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: visitor.blockedReason || 'Visitor is restricted from entering this premises.',
      visitor,
      visitRequest,
      pass: { passCode: pass.passCode, validFrom: pass.validFrom, validUntil: pass.validUntil },
    };
  }

  // Revocation check
  if (pass.isRevoked) {
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'REVOKED_PASS_SCAN',
      severity: 'HIGH',
      title: `Revoked Pass Scanned: ${pass.passCode}`,
      description: `Revoked pass for ${visitor.fullName} was scanned at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'PASS_REVOKED',
      banner: 'PASS REVOKED',
      reason: pass.revokeReason || 'This access pass has been revoked.',
      visitor,
      visitRequest,
      pass: { passCode: pass.passCode, validFrom: pass.validFrom, validUntil: pass.validUntil },
    };
  }

  // Already checked in / reused pass check
  if (pass.usedForEntry || visitRequest.status === 'INSIDE') {
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'REUSED_QR_SCAN',
      severity: 'HIGH',
      title: `Duplicate QR Scan: ${visitor.fullName}`,
      description: `Already-used pass ${pass.passCode} was scanned again at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ALREADY_USED',
      banner: 'VISITOR ALREADY CHECKED IN',
      reason: 'This pass has already been used for entry and cannot be reused.',
      visitor,
      visitRequest,
      pass: { passCode: pass.passCode, usedAt: pass.usedAt, validUntil: pass.validUntil },
    };
  }

  if (visitRequest.status === 'COMPLETED') {
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'REUSED_QR_SCAN',
      severity: 'HIGH',
      title: `Completed Visit Pass Re-scanned: ${pass.passCode}`,
      description: `Completed visit pass for ${visitor.fullName} was presented again at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ALREADY_USED',
      banner: 'ACCESS DENIED',
      reason: 'This visit has already been completed.',
      visitor,
      visitRequest,
    };
  }

  const now = new Date();

  // Expiry check (check before generic non-APPROVED status so expired visits return PASS EXPIRED)
  if (now > new Date(pass.validUntil) || visitRequest.status === 'EXPIRED') {
    if (visitRequest.status === 'APPROVED') {
      await VisitRequest.findByIdAndUpdate(visitRequest._id, { status: 'EXPIRED' });
    }
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'EXPIRED_QR_SCAN',
      severity: 'MEDIUM',
      title: `Expired QR Pass Scanned: ${visitor.fullName}`,
      description: `Expired pass ${pass.passCode} (valid until ${new Date(pass.validUntil).toLocaleString()}) was scanned at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'PASS_EXPIRED',
      banner: 'PASS EXPIRED',
      reason: 'This QR access pass has expired.',
      visitor,
      visitRequest,
      pass: { passCode: pass.passCode, validFrom: pass.validFrom, validUntil: pass.validUntil },
    };
  }

  if (visitRequest.status !== 'APPROVED') {
    await incrementFailedScan(pass, guardOrgId, guardUser._id, gateName);
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'INVALID_QR_SCAN',
      severity: 'MEDIUM',
      title: `Unapproved Visit Scan (${visitRequest.status})`,
      description: `Pass ${pass.passCode} with visit status ${visitRequest.status} was scanned at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: `Visit request is currently ${visitRequest.status}.`,
      visitor,
      visitRequest,
    };
  }

  if (now < new Date(pass.validFrom)) {
    return {
      valid: false,
      statusCode: 'ACCESS_DENIED',
      banner: 'ACCESS DENIED',
      reason: `Pass is not active until ${new Date(pass.validFrom).toLocaleTimeString()}.`,
      visitor,
      visitRequest,
      pass: { passCode: pass.passCode, validFrom: pass.validFrom, validUntil: pass.validUntil },
    };
  }

  // If validate-only preview (no checkIn yet), return valid without consuming the pass
  if (!checkIn) {
    return {
      valid: true,
      statusCode: 'ACCESS_GRANTED',
      banner: 'ACCESS GRANTED',
      reason: 'Pass verified and ready for entry.',
      checkedIn: false,
      visitor,
      visitRequest,
      pass: {
        _id: pass._id,
        passCode: pass.passCode,
        validFrom: pass.validFrom,
        validUntil: pass.validUntil,
      },
    };
  }

  // Atomic one-time entry consumption to prevent simultaneous duplicate scan races
  const consumedPass = await AccessPass.findOneAndUpdate(
    {
      _id: pass._id,
      usedForEntry: false,
      isRevoked: false,
      validUntil: { $gte: now },
    },
    {
      $set: {
        usedForEntry: true,
        usedAt: now,
      },
    },
    { new: true }
  );

  if (!consumedPass) {
    await createAlertAndNotify({
      organizationId: guardOrgId,
      type: 'REUSED_QR_SCAN',
      severity: 'HIGH',
      title: `Concurrent Duplicate Scan Blocked: ${pass.passCode}`,
      description: `Simultaneous duplicate scan of pass ${pass.passCode} was blocked at ${gateName}.`,
      visitorId: visitor._id,
      visitRequestId: visitRequest._id,
      accessPassId: pass._id,
      reportedBy: guardUser._id,
      gateName,
    });

    return {
      valid: false,
      statusCode: 'ALREADY_USED',
      banner: 'VISITOR ALREADY CHECKED IN',
      reason: 'Pass was already consumed for entry.',
      visitor,
      visitRequest,
    };
  }

  const entryLog = await EntryLog.create({
    visitRequestId: visitRequest._id,
    accessPassId: pass._id,
    visitorId: visitor._id,
    organizationId: guardOrgId,
    gateName,
    entryTime: now,
    entryGuardId: guardUser._id,
    status: 'ACTIVE',
  });

  visitRequest.status = 'INSIDE';
  visitRequest.gateName = gateName;
  await visitRequest.save();

  await Visitor.findByIdAndUpdate(visitor._id, {
    $inc: { totalVisits: 1 },
    $set: { lastVisitAt: now },
  });

  // Notify host that their visitor has arrived
  if (visitRequest.hostId) {
    await createNotification({
      organizationId: guardOrgId,
      recipientId: visitRequest.hostId._id || visitRequest.hostId,
      recipientRole: 'HOST',
      type: 'VISITOR_ARRIVED',
      title: `Visitor Arrived: ${visitor.fullName}`,
      message: `${visitor.fullName} checked in at ${gateName} to meet you (${visitRequest.purpose}).`,
      relatedVisitId: visitRequest._id,
    });
  }

  return {
    valid: true,
    statusCode: 'ACCESS_GRANTED',
    banner: 'ACCESS GRANTED',
    reason: 'Visitor verified and checked in successfully.',
    checkedIn: true,
    entryLog,
    visitor,
    visitRequest,
    pass: {
      _id: consumedPass._id,
      passCode: consumedPass.passCode,
      validFrom: consumedPass.validFrom,
      validUntil: consumedPass.validUntil,
      usedAt: consumedPass.usedAt,
    },
  };
}
