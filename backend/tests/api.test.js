import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../server.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from '../seed/seedData.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import Visitor from '../models/Visitor.js';
import VisitRequest from '../models/VisitRequest.js';
import AccessPass from '../models/AccessPass.js';
import { deriveOpaqueQrToken, generateNonce, sha256 } from '../utils/tokenUtils.js';

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/accessx_test';

describe('AccessX End-to-End API Integration Suite', () => {
  let seedResult;
  let adminToken;
  let guardToken;
  let hostCseToken;
  let hostEceToken;
  let hostCseId;
  let demoPasses;

  before(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB(TEST_DB_URI);
    seedResult = await seedDatabase({ reset: true, quiet: true });
    demoPasses = seedResult.demoPasses;
    hostCseId = seedResult.faculty[0]._id.toString();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@ramachandra.edu', password: 'Admin@123' });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;

    const guardLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'guard1@ramachandra.edu', password: 'Security@123' });
    assert.equal(guardLogin.status, 200);
    guardToken = guardLogin.body.token;

    const hostLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'cse.hod@ramachandra.edu', password: 'Host@123' });
    assert.equal(hostLogin.status, 200);
    hostCseToken = hostLogin.body.token;

    const eceLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ece.prof@ramachandra.edu', password: 'Host@123' });
    assert.equal(eceLogin.status, 200);
    hostEceToken = eceLogin.body.token;
  });

  after(async () => {
    await disconnectDB();
  });

  describe('1. Authentication & Role-Based Authorization', () => {
    it('rejects invalid password with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@ramachandra.edu', password: 'WrongPassword!' });
      assert.equal(res.status, 401);
    });

    it('rejects unauthenticated access to protected routes', async () => {
      const res = await request(app).get('/api/dashboard/admin');
      assert.equal(res.status, 401);
    });

    it('enforces role restrictions (Security cannot access admin dashboard or approve visits)', async () => {
      const dashRes = await request(app)
        .get('/api/dashboard/admin')
        .set('Authorization', `Bearer ${guardToken}`);
      assert.equal(dashRes.status, 403);

      const pendingRes = await request(app)
        .get('/api/visits/pending')
        .set('Authorization', `Bearer ${guardToken}`);
      assert.equal(pendingRes.status, 200);
      const pendingId = pendingRes.body.visits[0]._id;

      const approveRes = await request(app)
        .patch(`/api/visits/${pendingId}/approve`)
        .set('Authorization', `Bearer ${guardToken}`);
      assert.equal(approveRes.status, 403);
    });
  });

  describe('2. Public QR Visitor Registration & Validation', () => {
    it('rejects missing required fields and invalid phone number', async () => {
      const res = await request(app).post('/api/public/register').send({
        fullName: 'A',
        mobile: '123',
        hostId: hostCseId,
        department: 'Computer Science & Engineering',
        purpose: 'Hi',
        privacyConsentAccepted: false,
      });
      assert.equal(res.status, 400);
    });

    it('registers a valid public visitor request and prevents duplicate active submission', async () => {
      const payload = {
        fullName: 'Kiranmai Devi',
        mobile: '9876543210',
        email: 'kiranmai@example.com',
        companyOrOrganization: 'NASSCOM Skills',
        category: 'Guest',
        hostId: hostCseId,
        department: 'Computer Science & Engineering',
        purpose: 'Discuss MOU for student cloud certification',
        privacyConsentAccepted: true,
      };

      const res1 = await request(app).post('/api/public/register').send(payload);
      assert.equal(res1.status, 201);
      assert.equal(res1.body.request.status, 'PENDING');
      assert.ok(res1.body.request.requestCode);
      assert.ok(res1.body.claimSecret);

      // Duplicate submission should be blocked with 409
      const res2 = await request(app).post('/api/public/register').send(payload);
      assert.equal(res2.status, 409);

      // Public status check before approval has no pass
      const statusRes = await request(app)
        .get(`/api/public/visits/${res1.body.request.requestCode}`)
        .query({ claimSecret: res1.body.claimSecret });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.body.visit.status, 'PENDING');
      assert.equal(statusRes.body.pass, null);
    });
  });

  describe('3. Approval Workflow & Full Entry/Exit Lifecycle', () => {
    let liveRequestCode;
    let liveClaimSecret;
    let liveVisitId;
    let liveQrToken;
    let liveEntryLogId;

    it('completes public submit -> host approve -> pass generation -> gate entry -> duplicate block -> exit', async () => {
      // Step A: Visitor submits public request
      const regRes = await request(app).post('/api/public/register').send({
        fullName: 'Nikhil Varma',
        mobile: '9988776655',
        category: 'Interview Candidate',
        hostId: hostCseId,
        department: 'Computer Science & Engineering',
        purpose: 'Assistant Professor Technical Demo',
        privacyConsentAccepted: true,
      });
      assert.equal(regRes.status, 201);
      liveRequestCode = regRes.body.request.requestCode;
      liveClaimSecret = regRes.body.claimSecret;
      liveVisitId = regRes.body.request._id;

      // Step B: Another host (ECE) cannot approve CSE host's request
      const wrongHostApprove = await request(app)
        .patch(`/api/visits/${liveVisitId}/approve`)
        .set('Authorization', `Bearer ${hostEceToken}`);
      assert.equal(wrongHostApprove.status, 403);

      // Step C: Target host approves request -> QR pass generated
      const approveRes = await request(app)
        .patch(`/api/visits/${liveVisitId}/approve`)
        .set('Authorization', `Bearer ${hostCseToken}`);
      assert.equal(approveRes.status, 200);
      assert.equal(approveRes.body.visit.status, 'APPROVED');
      assert.ok(approveRes.body.pass.qrCodeDataUrl.startsWith('data:image/png;base64,'));

      // Step D: Visitor fetches approved QR pass using claimSecret
      const passRes = await request(app)
        .get(`/api/public/visits/${liveRequestCode}`)
        .query({ claimSecret: liveClaimSecret });
      assert.equal(passRes.status, 200);
      assert.equal(passRes.body.visit.status, 'APPROVED');
      assert.ok(passRes.body.pass.token);
      liveQrToken = passRes.body.pass.token;

      // Step E: Security guard scans QR pass to validate & check in
      const entryRes = await request(app)
        .post('/api/access/entry')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: liveQrToken, gateName: 'Main Entrance Gate' });
      assert.equal(entryRes.status, 201);
      assert.equal(entryRes.body.banner, 'ACCESS GRANTED');
      assert.equal(entryRes.body.visitRequest.status, 'INSIDE');
      liveEntryLogId = entryRes.body.entryLog._id;

      // Step F: Duplicate entry attempt must be rejected
      const dupRes = await request(app)
        .post('/api/access/entry')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: liveQrToken, gateName: 'Main Entrance Gate' });
      assert.equal(dupRes.status, 400);
      assert.equal(dupRes.body.banner, 'VISITOR ALREADY CHECKED IN');

      // Step G: Security guard records visitor exit
      const exitRes = await request(app)
        .post('/api/access/exit')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ entryLogId: liveEntryLogId });
      assert.equal(exitRes.status, 200);
      assert.equal(exitRes.body.entryLog.status, 'COMPLETED');

      // Step H: Second exit without active entry must be rejected
      const dupExitRes = await request(app)
        .post('/api/access/exit')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ entryLogId: liveEntryLogId });
      assert.equal(dupExitRes.status, 400);
    });

    it('rejects a visit request and prevents QR pass creation', async () => {
      const regRes = await request(app).post('/api/public/register').send({
        fullName: 'Suresh Raina',
        mobile: '9123456780',
        category: 'Vendor',
        hostId: hostCseId,
        department: 'Computer Science & Engineering',
        purpose: 'Unsolicited software sales pitch',
        privacyConsentAccepted: true,
      });
      assert.equal(regRes.status, 201);

      const rejRes = await request(app)
        .patch(`/api/visits/${regRes.body.request._id}/reject`)
        .set('Authorization', `Bearer ${hostCseToken}`)
        .send({ reason: 'Not scheduled for vendor demos today.' });
      assert.equal(rejRes.status, 200);
      assert.equal(rejRes.body.visit.status, 'REJECTED');

      const passCheck = await AccessPass.findOne({ visitRequestId: regRes.body.request._id });
      assert.equal(passCheck, null);
    });
  });

  describe('4. QR Pass Security Edge Cases', () => {
    it('denies invalid random QR token and creates alert', async () => {
      const res = await request(app)
        .post('/api/passes/validate')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: 'completely_invalid_forged_token_12345', checkIn: true });
      assert.equal(res.status, 200);
      assert.equal(res.body.valid, false);
      assert.equal(res.body.banner, 'ACCESS DENIED');
    });

    it('denies expired QR pass', async () => {
      const res = await request(app)
        .post('/api/passes/validate')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: demoPasses.expiredPass.rawToken, checkIn: true });
      assert.equal(res.status, 200);
      assert.equal(res.body.valid, false);
      assert.equal(res.body.banner, 'PASS EXPIRED');
    });

    it('denies revoked QR pass', async () => {
      const res = await request(app)
        .post('/api/passes/validate')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: demoPasses.revokedPass.rawToken, checkIn: true });
      assert.equal(res.status, 200);
      assert.equal(res.body.valid, false);
      assert.equal(res.body.banner, 'PASS REVOKED');
    });

    it('denies QR pass belonging to another organization', async () => {
      const otherOrg = await Organization.create({
        name: 'External Org',
        slug: 'external-org-test',
        type: 'Office',
      });
      const otherHash = await User.hashPassword('Test@123');
      const otherHost = await User.create({
        name: 'Other Host',
        email: 'otherhost@external.test',
        passwordHash: otherHash,
        role: 'HOST',
        organizationId: otherOrg._id,
        department: 'Ops',
      });
      const otherVisitor = await Visitor.create({
        visitorCode: 'VIS-EXT999',
        organizationId: otherOrg._id,
        fullName: 'External Visitor',
        mobile: '9999900000',
      });
      const otherVisit = await VisitRequest.create({
        requestCode: 'REQ-EXT-001',
        organizationId: otherOrg._id,
        visitorId: otherVisitor._id,
        hostId: otherHost._id,
        department: 'Ops',
        category: 'Guest',
        purpose: 'External visit',
        expectedArrival: new Date(),
        expectedDeparture: new Date(Date.now() + 3600000),
        status: 'APPROVED',
      });
      const nonce = generateNonce(16);
      const foreignToken = deriveOpaqueQrToken({
        passCode: 'AXP-EXT999',
        organizationId: otherOrg._id,
        tokenNonce: nonce,
      });
      await AccessPass.create({
        passCode: 'AXP-EXT999',
        visitRequestId: otherVisit._id,
        visitorId: otherVisitor._id,
        organizationId: otherOrg._id,
        issuedBy: otherHost._id,
        tokenHash: sha256(foreignToken),
        tokenNonce: nonce,
        validFrom: new Date(Date.now() - 60000),
        validUntil: new Date(Date.now() + 3600000),
      });

      const res = await request(app)
        .post('/api/passes/validate')
        .set('Authorization', `Bearer ${guardToken}`)
        .send({ token: foreignToken, checkIn: true });
      assert.equal(res.status, 200);
      assert.equal(res.body.valid, false);
      assert.equal(res.body.banner, 'ACCESS DENIED');
      assert.match(res.body.reason, /does not belong to this organization/i);
    });
  });

  describe('5. Dashboards, Alerts & CSV Export', () => {
    it('returns live MongoDB counts and charts for admin dashboard', async () => {
      const res = await request(app)
        .get('/api/dashboard/admin')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(res.status, 200);
      assert.ok(typeof res.body.summary.currentlyInside === 'number');
      assert.ok(res.body.charts.weeklyStats.length === 7);
      assert.ok(res.body.charts.visitorCategories.length > 0);
    });

    it('returns filtered visitor history and exports valid CSV', async () => {
      const histRes = await request(app)
        .get('/api/reports/visitors')
        .query({ status: 'COMPLETED', limit: 10 })
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(histRes.status, 200);
      assert.ok(histRes.body.records.length > 0);

      const csvRes = await request(app)
        .get('/api/reports/export')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(csvRes.status, 200);
      assert.match(csvRes.headers['content-type'], /text\/csv/);
      assert.match(csvRes.text, /Request ID,Visitor ID,Name,Phone/);
    });
  });
});
