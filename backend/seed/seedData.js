import dayjs from 'dayjs';
import { connectDB, disconnectDB } from '../config/db.js';
import env from '../config/env.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Visitor from '../models/Visitor.js';
import VisitRequest from '../models/VisitRequest.js';
import AccessPass from '../models/AccessPass.js';
import EntryLog from '../models/EntryLog.js';
import SecurityAlert from '../models/SecurityAlert.js';
import Notification from '../models/Notification.js';
import { deriveOpaqueQrToken, generateNonce, sha256 } from '../utils/tokenUtils.js';

export async function seedDatabase({ reset = true, quiet = false } = {}) {
  const log = (...args) => {
    if (!quiet) console.log(...args);
  };

  if (reset) {
    await Promise.all([
      Notification.deleteMany({}),
      SecurityAlert.deleteMany({}),
      EntryLog.deleteMany({}),
      AccessPass.deleteMany({}),
      VisitRequest.deleteMany({}),
      Visitor.deleteMany({}),
      User.deleteMany({}),
      Organization.deleteMany({}),
    ]);
    log('Cleared existing database collections.');
  } else {
    const existingOrg = await Organization.findOne({ slug: env.defaultOrgSlug });
    if (existingOrg) {
      log('Database already seeded. Use --reset to re-seed.');
      return { skipped: true, organization: existingOrg };
    }
  }

  // 1. Create Organization: Ramachandra College of Engineering
  const organization = await Organization.create({
    name: 'Ramachandra College of Engineering',
    slug: env.defaultOrgSlug,
    type: 'College',
    address: 'NH-16 Bypass Road, Eluru, Andhra Pradesh 534007',
    contactEmail: 'security@ramachandra.edu',
    contactPhone: '+91 8812 245600',
    departments: [
      'Administration',
      'Computer Science & Engineering',
      'Electronics & Communication',
      'Mechanical Engineering',
      'Civil Engineering',
      'Training & Placement',
      'Central Library',
    ],
    visitorCategories: [
      'Guest',
      'Parent',
      'Delivery',
      'Interview Candidate',
      'Vendor',
      'Maintenance',
      'Official Visitor',
      'Other',
    ],
    defaultPassValidityMinutes: 240,
    visitingHours: { start: '08:00', end: '18:30' },
    gates: [
      { name: 'Main Entrance Gate', code: 'GATE-01', location: 'NH-16 Front Entrance', isActive: true },
      { name: 'Academic Block Gate', code: 'GATE-02', location: 'East Wing Courtyard', isActive: true },
    ],
    requireHostApproval: true,
    isActive: true,
  });

  // 2. Create Users (1 Admin, 2 Security Guards, 5 Faculty Hosts)
  const [adminHash, secHash, hostHash] = await Promise.all([
    User.hashPassword('Admin@123'),
    User.hashPassword('Security@123'),
    User.hashPassword('Host@123'),
  ]);

  const admin = await User.create({
    name: 'Dr. Ramesh Babu',
    email: 'admin@ramachandra.edu',
    passwordHash: adminHash,
    role: 'ORG_ADMIN',
    organizationId: organization._id,
    department: 'Administration',
    designation: 'Chief Campus Administrator',
    phone: '9848011001',
  });

  const [guard1, guard2] = await User.create([
    {
      name: 'Suresh Kumar',
      email: 'guard1@ramachandra.edu',
      passwordHash: secHash,
      role: 'SECURITY',
      organizationId: organization._id,
      department: 'Campus Security',
      designation: 'Senior Gate Supervisor',
      phone: '9848022001',
      gateAssigned: 'Main Entrance Gate',
    },
    {
      name: 'Mahesh Reddy',
      email: 'guard2@ramachandra.edu',
      passwordHash: secHash,
      role: 'SECURITY',
      organizationId: organization._id,
      department: 'Campus Security',
      designation: 'Gate Security Officer',
      phone: '9848022002',
      gateAssigned: 'Academic Block Gate',
    },
  ]);

  const faculty = await User.create([
    {
      name: 'Prof. Anitha Sharma',
      email: 'cse.hod@ramachandra.edu',
      passwordHash: hostHash,
      role: 'HOST',
      organizationId: organization._id,
      department: 'Computer Science & Engineering',
      designation: 'Head of Department (CSE)',
      phone: '9848033001',
    },
    {
      name: 'Dr. Venkat Rao',
      email: 'ece.prof@ramachandra.edu',
      passwordHash: hostHash,
      role: 'HOST',
      organizationId: organization._id,
      department: 'Electronics & Communication',
      designation: 'Professor (ECE)',
      phone: '9848033002',
    },
    {
      name: 'Prof. Kiran Desai',
      email: 'mech.prof@ramachandra.edu',
      passwordHash: hostHash,
      role: 'HOST',
      organizationId: organization._id,
      department: 'Mechanical Engineering',
      designation: 'Associate Professor (MECH)',
      phone: '9848033003',
    },
    {
      name: 'Ms. Priya Nair',
      email: 'placement@ramachandra.edu',
      passwordHash: hostHash,
      role: 'HOST',
      organizationId: organization._id,
      department: 'Training & Placement',
      designation: 'Training & Placement Officer',
      phone: '9848033004',
    },
    {
      name: 'Mr. Srinivas Murthy',
      email: 'registrar@ramachandra.edu',
      passwordHash: hostHash,
      role: 'HOST',
      organizationId: organization._id,
      department: 'Administration',
      designation: 'Academic Registrar',
      phone: '9848033005',
    },
  ]);

  // 3. Create 22 Fictional Visitors
  const visitorSpecs = [
    { name: 'Arjun Verma', mobile: '9000110001', email: 'arjun.verma@example.com', org: 'TechNova Solutions', cat: 'Interview Candidate', veh: 'AP37CD4421' },
    { name: 'Lakshmi Narayana', mobile: '9000110002', email: 'lakshmi.n@example.com', org: 'Parent (Roll 22CSE041)', cat: 'Parent', veh: '' },
    { name: 'Vikramjit Singh', mobile: '9000110003', email: 'vikram.s@example.com', org: 'BlueDart Logistics', cat: 'Delivery', veh: 'AP37TT8890' },
    { name: 'Meenakshi Iyer', mobile: '9000110004', email: 'meenakshi@example.com', org: 'AICTE Inspection Team', cat: 'Official Visitor', veh: 'AP16AB1020' },
    { name: 'Karthikeya Reddy', mobile: '9000110005', email: 'karthik.r@example.com', org: 'CloudScale India', cat: 'Guest', veh: '' },
    { name: 'Sandeep Kulkarni', mobile: '9000110006', email: 'sandeep.k@example.com', org: 'VoltGrid Electricals', cat: 'Maintenance', veh: 'AP37MN3312' },
    { name: 'Divya Bharathi', mobile: '9000110007', email: 'divya.b@example.com', org: 'Parent (Roll 23ECE019)', cat: 'Parent', veh: '' },
    { name: 'Rohan Malhotra', mobile: '9000110008', email: 'rohan.m@example.com', org: 'Infosys Campus Hiring', cat: 'Interview Candidate', veh: 'TS09EF5561' },
    { name: 'Nandini Gupta', mobile: '9000110009', email: 'nandini.g@example.com', org: 'Apex Lab Instruments', cat: 'Vendor', veh: 'AP37PQ9011' },
    { name: 'Harsha Vardhan', mobile: '9000110010', email: 'harsha.v@example.com', org: 'JNTU Academic Audit', cat: 'Official Visitor', veh: '' },
    { name: 'Praveen Joshi', mobile: '9000110011', email: 'praveen.j@example.com', org: 'Delhivery Express', cat: 'Delivery', veh: 'AP37DE1122' },
    { name: 'Sneha Chawla', mobile: '9000110012', email: 'sneha.c@example.com', org: 'Wipro Talent Team', cat: 'Guest', veh: '' },
    { name: 'Bala Subramanyam', mobile: '9000110013', email: 'bala.s@example.com', org: 'Parent (Roll 21ME008)', cat: 'Parent', veh: 'AP37XY7744' },
    { name: 'Deepak Chopra', mobile: '9000110014', email: 'deepak.c@example.com', org: 'CoolAir HVAC Services', cat: 'Maintenance', veh: '' },
    { name: 'Anjali Menon', mobile: '9000110015', email: 'anjali.m@example.com', org: 'IEEE Student Chapter', cat: 'Guest', veh: '' },
    { name: 'Tarun Teja', mobile: '9000110016', email: 'tarun.t@example.com', org: 'SmartPrint Supplies', cat: 'Vendor', veh: 'AP37UV2209' },
    { name: 'Kavitha Rao', mobile: '9000110017', email: 'kavitha.r@example.com', org: 'Parent (Roll 24CSE102)', cat: 'Parent', veh: '' },
    { name: 'Siddharth Roy', mobile: '9000110018', email: 'siddharth.r@example.com', org: 'Cognizant Recruitment', cat: 'Interview Candidate', veh: '' },
    { name: 'Manoj Tiwari', mobile: '9000110019', email: 'manoj.t@example.com', org: 'GreenCampus Solar', cat: 'Vendor', veh: 'AP37KL6043' },
    { name: 'Pooja Hegde', mobile: '9000110020', email: 'pooja.h@example.com', org: 'Alumni Association', cat: 'Guest', veh: '' },
    { name: 'Farhan Akhtar', mobile: '9000110021', email: 'farhan.a@example.com', org: 'NetSecure Systems', cat: 'Maintenance', veh: '' },
    {
      name: 'Rakesh Bansal',
      mobile: '9000110022',
      email: 'rakesh.b@example.com',
      org: 'Unverified Solicitations',
      cat: 'Other',
      veh: '',
      isBlocked: true,
      blockedReason: 'Repeated unauthorized campus entry attempts without host verification.',
    },
  ];

  const visitors = await Visitor.create(
    visitorSpecs.map((v, idx) => ({
      visitorCode: `VIS-${String(1001 + idx)}`,
      organizationId: organization._id,
      fullName: v.name,
      mobile: v.mobile,
      email: v.email,
      companyOrOrganization: v.org,
      defaultCategory: v.cat,
      vehicleNumber: v.veh,
      isBlocked: Boolean(v.isBlocked),
      blockedReason: v.blockedReason || '',
      blockedBy: v.isBlocked ? admin._id : undefined,
      blockedAt: v.isBlocked ? dayjs().subtract(3, 'day').toDate() : undefined,
      totalVisits: idx < 14 ? 1 : 0,
      lastVisitAt: idx < 14 ? dayjs().subtract(idx % 5, 'day').toDate() : undefined,
    }))
  );

  // Helper to create visit + optional pass + optional entry log
  const now = dayjs();
  let reqSeq = 1;
  let passSeq = 1;
  const createdPassesForDemo = {};

  async function seedVisit({
    visitor,
    host,
    category,
    purpose,
    status,
    createdAt,
    expectedArrival,
    expectedDeparture,
    entryTime,
    exitTime,
    guardIn = guard1,
    guardOut = guard1,
    passRevoked = false,
    revokeReason = '',
    rejectionReason = '',
    source = 'PUBLIC_QR',
    demoTag = null,
  }) {
    const requestCode = `REQ-2026-${String(reqSeq).padStart(4, '0')}`;
    reqSeq += 1;

    const visit = await VisitRequest.create({
      requestCode,
      organizationId: organization._id,
      visitorId: visitor._id,
      hostId: host._id,
      department: host.department,
      category: category || visitor.defaultCategory,
      purpose,
      vehicleNumber: visitor.vehicleNumber,
      expectedArrival,
      expectedDeparture,
      status,
      source,
      reviewedBy: status !== 'PENDING' ? host._id : undefined,
      reviewedAt: status !== 'PENDING' ? dayjs(createdAt).add(10, 'minute').toDate() : undefined,
      rejectionReason,
      gateName: guardIn.gateAssigned || 'Main Entrance Gate',
      createdAt,
      updatedAt: exitTime || entryTime || createdAt,
    });

    let pass = null;
    let rawToken = null;
    if (['APPROVED', 'INSIDE', 'COMPLETED', 'EXPIRED'].includes(status)) {
      const passCode = `AXP-${String(100000 + passSeq)}`;
      passSeq += 1;
      const tokenNonce = generateNonce(24);
      rawToken = deriveOpaqueQrToken({
        passCode,
        organizationId: organization._id,
        tokenNonce,
      });

      pass = await AccessPass.create({
        passCode,
        visitRequestId: visit._id,
        visitorId: visitor._id,
        organizationId: organization._id,
        issuedBy: host._id,
        tokenHash: sha256(rawToken),
        tokenNonce,
        validFrom: dayjs(expectedArrival).subtract(30, 'minute').toDate(),
        validUntil: expectedDeparture,
        usedForEntry: status === 'INSIDE' || status === 'COMPLETED',
        usedAt: entryTime || undefined,
        isRevoked: passRevoked,
        revokedBy: passRevoked ? admin._id : undefined,
        revokedAt: passRevoked ? new Date() : undefined,
        revokeReason,
        createdAt,
      });

      if (demoTag) {
        createdPassesForDemo[demoTag] = { passCode, requestCode, rawToken };
      }
    }

    if ((status === 'INSIDE' || status === 'COMPLETED') && pass && entryTime) {
      const durationMinutes =
        status === 'COMPLETED' && exitTime
          ? Math.max(5, Math.round((new Date(exitTime).getTime() - new Date(entryTime).getTime()) / 60000))
          : 0;

      await EntryLog.create({
        visitRequestId: visit._id,
        accessPassId: pass._id,
        visitorId: visitor._id,
        organizationId: organization._id,
        gateName: guardIn.gateAssigned || 'Main Entrance Gate',
        entryTime,
        exitTime: status === 'COMPLETED' ? exitTime : undefined,
        entryGuardId: guardIn._id,
        exitGuardId: status === 'COMPLETED' ? guardOut._id : undefined,
        status: status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        durationMinutes,
      });
    }

    return { visit, pass, rawToken };
  }

  // --- TODAY'S ACTIVE / DEMO RECORDS ---
  // 3 Pending approvals (today)
  await seedVisit({
    visitor: visitors[1],
    host: faculty[0],
    purpose: 'Discuss semester attendance and project progress for roll 22CSE041',
    status: 'PENDING',
    createdAt: now.subtract(25, 'minute').toDate(),
    expectedArrival: now.add(15, 'minute').toDate(),
    expectedDeparture: now.add(3, 'hour').toDate(),
  });

  await seedVisit({
    visitor: visitors[7],
    host: faculty[3],
    purpose: 'Campus recruitment coordination meeting for final year CSE/ECE',
    status: 'PENDING',
    createdAt: now.subtract(40, 'minute').toDate(),
    expectedArrival: now.add(30, 'minute').toDate(),
    expectedDeparture: now.add(4, 'hour').toDate(),
  });

  await seedVisit({
    visitor: visitors[10],
    host: faculty[4],
    purpose: 'Deliver sealed university examination stationery parcel',
    status: 'PENDING',
    createdAt: now.subtract(12, 'minute').toDate(),
    expectedArrival: now.toDate(),
    expectedDeparture: now.add(1, 'hour').toDate(),
  });

  // 3 Approved visitors waiting at gate / expected today (with valid QR passes ready for live scan!)
  await seedVisit({
    visitor: visitors[0],
    host: faculty[0],
    purpose: 'Guest lecture on Cloud-Native Security & Zero Trust Architecture',
    status: 'APPROVED',
    createdAt: now.subtract(2, 'hour').toDate(),
    expectedArrival: now.subtract(15, 'minute').toDate(),
    expectedDeparture: now.add(5, 'hour').toDate(),
    source: 'HOST_INVITE',
    demoTag: 'validApprovedPass',
  });

  await seedVisit({
    visitor: visitors[3],
    host: faculty[4],
    purpose: 'Annual AICTE infrastructure and laboratory compliance review',
    status: 'APPROVED',
    createdAt: now.subtract(90, 'minute').toDate(),
    expectedArrival: now.toDate(),
    expectedDeparture: now.add(6, 'hour').toDate(),
    source: 'ADMIN_ENTRY',
  });

  await seedVisit({
    visitor: visitors[17],
    host: faculty[3],
    purpose: 'Technical panel interview setup in Placement Seminar Hall',
    status: 'APPROVED',
    createdAt: now.subtract(50, 'minute').toDate(),
    expectedArrival: now.add(10, 'minute').toDate(),
    expectedDeparture: now.add(4, 'hour').toDate(),
  });

  // 3 Currently INSIDE visitors (1 overstaying!)
  const inside1 = await seedVisit({
    visitor: visitors[4],
    host: faculty[0],
    purpose: 'Final year capstone project evaluation',
    status: 'INSIDE',
    createdAt: now.subtract(3, 'hour').toDate(),
    expectedArrival: now.subtract(2, 'hour').toDate(),
    expectedDeparture: now.add(3, 'hour').toDate(),
    entryTime: now.subtract(105, 'minute').toDate(),
    guardIn: guard1,
  });

  const inside2 = await seedVisit({
    visitor: visitors[8],
    host: faculty[1],
    purpose: 'Oscilloscope calibration & ECE lab equipment handover',
    status: 'INSIDE',
    createdAt: now.subtract(4, 'hour').toDate(),
    expectedArrival: now.subtract(3, 'hour').toDate(),
    expectedDeparture: now.add(2, 'hour').toDate(),
    entryTime: now.subtract(140, 'minute').toDate(),
    guardIn: guard2,
  });

  // Overstay visitor (expectedDeparture was 90 minutes ago!)
  const overstayVisit = await seedVisit({
    visitor: visitors[5],
    host: faculty[2],
    purpose: 'Main substation backup generator maintenance check',
    status: 'INSIDE',
    createdAt: now.subtract(6, 'hour').toDate(),
    expectedArrival: now.subtract(5, 'hour').toDate(),
    expectedDeparture: now.subtract(75, 'minute').toDate(),
    entryTime: now.subtract(5, 'hour').toDate(),
    guardIn: guard1,
  });

  // 2 Completed visits today
  await seedVisit({
    visitor: visitors[2],
    host: faculty[4],
    purpose: 'Courier delivery for Registrar Office',
    status: 'COMPLETED',
    createdAt: now.subtract(5, 'hour').toDate(),
    expectedArrival: now.subtract(4, 'hour').toDate(),
    expectedDeparture: now.subtract(2, 'hour').toDate(),
    entryTime: now.subtract(4, 'hour').toDate(),
    exitTime: now.subtract(3, 'hour').subtract(35, 'minute').toDate(),
    guardIn: guard1,
    guardOut: guard1,
  });

  await seedVisit({
    visitor: visitors[6],
    host: faculty[1],
    purpose: 'Parent meeting regarding ECE internship NOC',
    status: 'COMPLETED',
    createdAt: now.subtract(4, 'hour').toDate(),
    expectedArrival: now.subtract(3, 'hour').toDate(),
    expectedDeparture: now.subtract(1, 'hour').toDate(),
    entryTime: now.subtract(3, 'hour').toDate(),
    exitTime: now.subtract(2, 'hour').subtract(10, 'minute').toDate(),
    guardIn: guard2,
    guardOut: guard2,
  });

  // 1 Expired pass (for testing EXPIRED scan!)
  const expiredVisit = await seedVisit({
    visitor: visitors[15],
    host: faculty[4],
    purpose: 'Printing paper quotation discussion',
    status: 'EXPIRED',
    createdAt: now.subtract(1, 'day').toDate(),
    expectedArrival: now.subtract(1, 'day').toDate(),
    expectedDeparture: now.subtract(18, 'hour').toDate(),
    demoTag: 'expiredPass',
  });

  // 1 Revoked pass (for testing REVOKED scan!)
  const revokedVisit = await seedVisit({
    visitor: visitors[20],
    host: faculty[0],
    purpose: 'Unscheduled firewall hardware audit',
    status: 'APPROVED',
    createdAt: now.subtract(3, 'hour').toDate(),
    expectedArrival: now.subtract(2, 'hour').toDate(),
    expectedDeparture: now.add(4, 'hour').toDate(),
    passRevoked: true,
    revokeReason: 'Vendor visit rescheduled to next week by Admin.',
    demoTag: 'revokedPass',
  });

  // 2 Rejected visits
  await seedVisit({
    visitor: visitors[13],
    host: faculty[2],
    purpose: 'Unannounced HVAC inspection without work order',
    status: 'REJECTED',
    createdAt: now.subtract(2, 'hour').toDate(),
    expectedArrival: now.subtract(1, 'hour').toDate(),
    expectedDeparture: now.add(1, 'hour').toDate(),
    rejectionReason: 'No valid maintenance work order registered with Estate Office.',
  });

  // --- HISTORICAL VISITS ACROSS LAST 6 DAYS (populates charts & visitor history!) ---
  const historicalTemplates = [
    { daysAgo: 1, hour: 9, vIdx: 9, fIdx: 4, purpose: 'Academic inspection follow-up', dur: 110, status: 'COMPLETED' },
    { daysAgo: 1, hour: 11, vIdx: 11, fIdx: 3, purpose: 'Pre-placement talk planning', dur: 85, status: 'COMPLETED' },
    { daysAgo: 1, hour: 14, vIdx: 12, fIdx: 2, purpose: 'Parent fee & scholarship inquiry', dur: 45, status: 'COMPLETED' },
    { daysAgo: 1, hour: 16, vIdx: 14, fIdx: 0, purpose: 'IEEE Hackathon sponsorship briefing', dur: 60, status: 'REJECTED', rej: 'Rescheduled by CSE HOD.' },
    { daysAgo: 2, hour: 10, vIdx: 16, fIdx: 0, purpose: 'First year student admission verification', dur: 55, status: 'COMPLETED' },
    { daysAgo: 2, hour: 11, vIdx: 18, fIdx: 2, purpose: 'Rooftop solar inverter telemetry check', dur: 130, status: 'COMPLETED' },
    { daysAgo: 2, hour: 15, vIdx: 19, fIdx: 3, purpose: 'Alumni mentorship talk', dur: 95, status: 'COMPLETED' },
    { daysAgo: 3, hour: 9, vIdx: 0, fIdx: 0, purpose: 'Industry advisory board meeting', dur: 140, status: 'COMPLETED' },
    { daysAgo: 3, hour: 12, vIdx: 2, fIdx: 4, purpose: 'Library books parcel delivery', dur: 25, status: 'COMPLETED' },
    { daysAgo: 3, hour: 14, vIdx: 8, fIdx: 1, purpose: 'VLSI lab workstation installation', dur: 180, status: 'COMPLETED' },
    { daysAgo: 4, hour: 10, vIdx: 4, fIdx: 0, purpose: 'AI workshop curriculum review', dur: 90, status: 'COMPLETED' },
    { daysAgo: 4, hour: 13, vIdx: 15, fIdx: 4, purpose: 'Printer cartridge vendor supply', dur: 35, status: 'COMPLETED' },
    { daysAgo: 4, hour: 16, vIdx: 5, fIdx: 2, purpose: 'Transformer safety check', dur: 75, status: 'COMPLETED' },
    { daysAgo: 5, hour: 10, vIdx: 3, fIdx: 4, purpose: 'NAAC documentation consultation', dur: 150, status: 'COMPLETED' },
    { daysAgo: 5, hour: 11, vIdx: 7, fIdx: 3, purpose: 'Mock interview drive coordination', dur: 120, status: 'COMPLETED' },
    { daysAgo: 5, hour: 15, vIdx: 1, fIdx: 0, purpose: 'Parent hostel clearance query', dur: 40, status: 'COMPLETED' },
    { daysAgo: 6, hour: 9, vIdx: 19, fIdx: 3, purpose: 'Annual alumni meet logistics', dur: 100, status: 'COMPLETED' },
    { daysAgo: 6, hour: 12, vIdx: 10, fIdx: 1, purpose: 'ECE robotics kit courier delivery', dur: 20, status: 'COMPLETED' },
  ];

  for (const t of historicalTemplates) {
    const start = dayjs().subtract(t.daysAgo, 'day').hour(t.hour).minute(15).second(0);
    const arrival = start.add(20, 'minute');
    const departure = arrival.add(4, 'hour');
    const exit = arrival.add(t.dur, 'minute');

    await seedVisit({
      visitor: visitors[t.vIdx],
      host: faculty[t.fIdx],
      purpose: t.purpose,
      status: t.status,
      createdAt: start.toDate(),
      expectedArrival: arrival.toDate(),
      expectedDeparture: departure.toDate(),
      entryTime: t.status === 'COMPLETED' ? arrival.toDate() : undefined,
      exitTime: t.status === 'COMPLETED' ? exit.toDate() : undefined,
      guardIn: t.daysAgo % 2 === 0 ? guard1 : guard2,
      guardOut: t.daysAgo % 2 === 0 ? guard1 : guard2,
      rejectionReason: t.rej || '',
    });
  }

  // 4. Create Security Alerts
  const alert1 = await SecurityAlert.create({
    organizationId: organization._id,
    type: 'EXPIRED_QR_SCAN',
    severity: 'MEDIUM',
    title: `Expired QR Pass Scanned: ${visitors[15].fullName}`,
    description: `Expired pass ${expiredVisit.pass.passCode} was scanned at Main Entrance Gate after validity elapsed.`,
    visitorId: visitors[15]._id,
    visitRequestId: expiredVisit.visit._id,
    accessPassId: expiredVisit.pass._id,
    reportedBy: guard1._id,
    gateName: 'Main Entrance Gate',
    status: 'OPEN',
    createdAt: now.subtract(45, 'minute').toDate(),
  });

  const alert2 = await SecurityAlert.create({
    organizationId: organization._id,
    type: 'OVERSTAY_VISITOR',
    severity: 'HIGH',
    title: `Visitor Overstay: ${visitors[5].fullName}`,
    description: `${visitors[5].fullName} (${visitors[5].visitorCode}) exceeded expected departure by 75 min (Host: ${faculty[2].name}).`,
    visitorId: visitors[5]._id,
    visitRequestId: overstayVisit.visit._id,
    accessPassId: overstayVisit.pass._id,
    gateName: 'Main Entrance Gate',
    status: 'OPEN',
    createdAt: now.subtract(20, 'minute').toDate(),
  });

  await SecurityAlert.create({
    organizationId: organization._id,
    type: 'REUSED_QR_SCAN',
    severity: 'HIGH',
    title: `Duplicate QR Scan: ${visitors[4].fullName}`,
    description: `Already checked-in pass ${inside1.pass.passCode} was presented a second time at Academic Block Gate.`,
    visitorId: visitors[4]._id,
    visitRequestId: inside1.visit._id,
    accessPassId: inside1.pass._id,
    reportedBy: guard2._id,
    gateName: 'Academic Block Gate',
    status: 'OPEN',
    createdAt: now.subtract(35, 'minute').toDate(),
  });

  await SecurityAlert.create({
    organizationId: organization._id,
    type: 'BLOCKED_VISITOR_ATTEMPT',
    severity: 'CRITICAL',
    title: `Blocked Visitor Registration Attempt: ${visitors[21].fullName}`,
    description: `Blocked visitor ${visitors[21].fullName} (${visitors[21].mobile}) attempted entrance registration.`,
    visitorId: visitors[21]._id,
    reportedBy: guard1._id,
    gateName: 'Main Entrance Gate',
    status: 'RESOLVED',
    resolvedBy: admin._id,
    resolvedAt: now.subtract(1, 'day').toDate(),
    resolutionNotes: 'Security desk denied entry and verified perimeter log.',
    createdAt: now.subtract(1, 'day').subtract(2, 'hour').toDate(),
  });

  // 5. Create In-App Notifications
  await Notification.insertMany([
    {
      organizationId: organization._id,
      recipientId: faculty[0]._id,
      recipientRole: 'HOST',
      type: 'NEW_VISIT_REQUEST',
      title: `New Visit Request: ${visitors[1].fullName}`,
      message: `${visitors[1].fullName} (Parent) requested access to meet you.`,
    },
    {
      organizationId: organization._id,
      recipientId: faculty[0]._id,
      recipientRole: 'HOST',
      type: 'VISITOR_ARRIVED',
      title: `Visitor Arrived: ${visitors[4].fullName}`,
      message: `${visitors[4].fullName} checked in at Main Entrance Gate.`,
    },
    {
      organizationId: organization._id,
      recipientId: admin._id,
      recipientRole: 'ORG_ADMIN',
      type: 'SECURITY_ALERT',
      title: alert1.title,
      message: alert1.description,
      relatedAlertId: alert1._id,
    },
    {
      organizationId: organization._id,
      recipientId: admin._id,
      recipientRole: 'ORG_ADMIN',
      type: 'OVERSTAY_WARNING',
      title: alert2.title,
      message: alert2.description,
      relatedAlertId: alert2._id,
    },
  ]);

  log('Seeded Ramachandra College of Engineering successfully.');
  return {
    organization,
    admin,
    guards: [guard1, guard2],
    faculty,
    visitors,
    demoPasses: createdPassesForDemo,
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectRun) {
  const shouldReset = process.argv.includes('--reset') || true;
  connectDB()
    .then(() => seedDatabase({ reset: shouldReset }))
    .then((res) => {
      if (res?.demoPasses?.validApprovedPass) {
        console.log('Sample valid QR passCode:', res.demoPasses.validApprovedPass.passCode);
      }
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
