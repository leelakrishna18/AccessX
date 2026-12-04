import User from '../models/User.js';

export async function listUsers(req, res, next) {
  try {
    const { role, department, search, isActive } = req.query;
    const filter = { organizationId: req.user.organizationId };

    if (role) filter.role = role;
    if (department) filter.department = department;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { department: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).sort({ role: 1, name: 1 });
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, password, role, department, designation, phone, gateAssigned } = req.body;

    // Only SUPER_ADMIN can create another SUPER_ADMIN
    if (role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Only Super Admin can create Super Admin accounts.' });
    }

    const existing = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({
      name,
      email: String(email).trim().toLowerCase(),
      passwordHash,
      role,
      organizationId: req.user.organizationId,
      department: department || '',
      designation: designation || '',
      phone: phone || '',
      gateAssigned: gateAssigned || '',
    });

    return res.status(201).json({
      message: 'User account created successfully.',
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const { name, department, designation, phone, gateAssigned, isActive, role, password } =
      req.body;

    if (role && role === 'SUPER_ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ message: 'Cannot elevate user to Super Admin.' });
    }

    if (name !== undefined) user.name = name;
    if (department !== undefined) user.department = department;
    if (designation !== undefined) user.designation = designation;
    if (phone !== undefined) user.phone = phone;
    if (gateAssigned !== undefined) user.gateAssigned = gateAssigned;
    if (isActive !== undefined) user.isActive = isActive;
    if (role !== undefined) user.role = role;
    if (password && password.length >= 6) {
      user.passwordHash = await User.hashPassword(password);
    }

    await user.save();
    return res.json({ message: 'User updated successfully.', user: user.toSafeObject() });
  } catch (err) {
    return next(err);
  }
}

export async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organizationId: req.user.organizationId,
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot deactivate your own account.' });
    }

    user.isActive = !user.isActive;
    await user.save();

    return res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully.`,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}
