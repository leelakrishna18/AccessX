import Organization from '../models/Organization.js';
import User from '../models/User.js';
import env from '../config/env.js';

export async function getOrganizations(req, res, next) {
  try {
    const filter =
      req.user.role === 'SUPER_ADMIN'
        ? {}
        : { _id: req.user.organizationId };
    const organizations = await Organization.find(filter).sort({ createdAt: -1 });
    return res.json({ organizations });
  } catch (err) {
    return next(err);
  }
}

export async function getOrganizationById(req, res, next) {
  try {
    const org = await Organization.findById(req.params.id);
    if (!org) {
      return res.status(404).json({ message: 'Organization not found.' });
    }
    if (
      req.user.role !== 'SUPER_ADMIN' &&
      org._id.toString() !== req.user.organizationId.toString()
    ) {
      return res.status(403).json({ message: 'Access denied for this organization.' });
    }
    return res.json({ organization: org });
  } catch (err) {
    return next(err);
  }
}

export async function updateOrganization(req, res, next) {
  try {
    const org = await Organization.findById(req.params.id);
    if (!org) {
      return res.status(404).json({ message: 'Organization not found.' });
    }
    if (
      req.user.role !== 'SUPER_ADMIN' &&
      org._id.toString() !== req.user.organizationId.toString()
    ) {
      return res.status(403).json({ message: 'Access denied for this organization.' });
    }

    const allowedFields = [
      'name',
      'type',
      'address',
      'contactEmail',
      'contactPhone',
      'departments',
      'visitorCategories',
      'defaultPassValidityMinutes',
      'visitingHours',
      'gates',
      'requireHostApproval',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        org[field] = req.body[field];
      }
    }

    await org.save();
    return res.json({ message: 'Organization settings updated.', organization: org });
  } catch (err) {
    return next(err);
  }
}

export async function getPublicOrganizationConfig(req, res, next) {
  try {
    const slug = (req.params.slug || env.defaultOrgSlug).toLowerCase();
    let org = await Organization.findOne({ slug, isActive: true });
    if (!org) {
      org = await Organization.findOne({ isActive: true }).sort({ createdAt: 1 });
    }
    if (!org) {
      return res.status(404).json({ message: 'Organization not found.' });
    }

    const hosts = await User.find({
      organizationId: org._id,
      role: { $in: ['HOST', 'ORG_ADMIN', 'SUPER_ADMIN'] },
      isActive: true,
    })
      .select('name department designation role')
      .sort({ department: 1, name: 1 });

    return res.json({
      organization: {
        _id: org._id,
        name: org.name,
        slug: org.slug,
        type: org.type,
        address: org.address,
        departments: org.departments,
        visitorCategories: org.visitorCategories,
        visitingHours: org.visitingHours,
        gates: org.gates.filter((g) => g.isActive),
        defaultPassValidityMinutes: org.defaultPassValidityMinutes,
      },
      hosts,
    });
  } catch (err) {
    return next(err);
  }
}
