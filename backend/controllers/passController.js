import AccessPass from '../models/AccessPass.js';
import { buildPassPayload, validateAndProcessQrScan } from '../services/passService.js';

export async function getPassById(req, res, next) {
  try {
    const pass = await AccessPass.findOne({
      $or: [{ _id: req.params.id.match(/^[0-9a-fA-F]{24}$/) ? req.params.id : null }, { passCode: req.params.id }],
      organizationId: req.user.organizationId,
    }).populate('visitRequestId', 'hostId');

    if (!pass) {
      return res.status(404).json({ message: 'Access pass not found.' });
    }

    if (
      req.user.role === 'HOST' &&
      pass.visitRequestId?.hostId?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Forbidden. You can only view passes for your own visitors.' });
    }

    const payload = await buildPassPayload(pass, true);
    return res.json({ pass: payload });
  } catch (err) {
    return next(err);
  }
}

export async function validatePass(req, res, next) {
  try {
    const { token, gateName = 'Main Entrance Gate', checkIn = false } = req.body;
    const result = await validateAndProcessQrScan({
      rawToken: token,
      guardUser: req.user,
      gateName,
      checkIn: Boolean(checkIn),
    });

    const httpStatus = result.valid ? 200 : 200;
    // Note: Returning 200 with structured { valid: false, statusCode, banner, reason }
    // allows the security scanner UI to render rich ACCESS DENIED / PASS EXPIRED / PASS REVOKED cards cleanly.
    return res.status(httpStatus).json(result);
  } catch (err) {
    return next(err);
  }
}

export async function revokePass(req, res, next) {
  try {
    const pass = await AccessPass.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    }).populate('visitRequestId');

    if (!pass) {
      return res.status(404).json({ message: 'Access pass not found.' });
    }

    if (
      req.user.role === 'HOST' &&
      pass.visitRequestId?.hostId?.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: 'Forbidden. You cannot revoke another host pass.' });
    }

    if (pass.isRevoked) {
      return res.status(400).json({ message: 'Access pass is already revoked.' });
    }

    pass.isRevoked = true;
    pass.revokedBy = req.user._id;
    pass.revokedAt = new Date();
    pass.revokeReason = req.body.reason || 'Revoked by administrator';
    await pass.save();

    return res.json({ message: 'Access pass revoked successfully.', pass });
  } catch (err) {
    return next(err);
  }
}
