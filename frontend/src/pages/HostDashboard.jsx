import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  QrCode,
  UserCheck,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import { CardSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

export default function HostDashboard() {
  const { user, organization } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [generatedPass, setGeneratedPass] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingId, setProcessingId] = useState(null);

  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    companyOrOrganization: '',
    category: 'Guest',
    vehicleNumber: '',
    purpose: '',
    expectedArrival: dayjs().format('YYYY-MM-DDTHH:mm'),
    expectedDeparture: dayjs().add(3, 'hour').format('YYYY-MM-DDTHH:mm'),
  });

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/dashboard/host');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load host dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleApprove = async (visitId) => {
    setProcessingId(visitId);
    try {
      const res = await api.patch(`/visits/${visitId}/approve`);
      toast.success('Visitor approved & temporary QR pass issued');
      setGeneratedPass(res.data.pass);
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve visitor');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setProcessingId(rejectTarget._id);
    try {
      await api.patch(`/visits/${rejectTarget._id}/reject`, {
        reason: rejectReason || 'Declined by host.',
      });
      toast.success('Visit request rejected');
      setRejectTarget(null);
      setRejectReason('');
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    setProcessingId('INVITE');
    try {
      const res = await api.post('/visits', {
        ...inviteForm,
        department: user?.department || 'General',
        preApprove: true,
      });
      toast.success('Pre-approved visitor invitation & QR pass generated');
      setInviteOpen(false);
      setGeneratedPass(res.data.pass);
      setInviteForm({
        fullName: '',
        mobile: '',
        email: '',
        companyOrOrganization: '',
        category: 'Guest',
        vehicleNumber: '',
        purpose: '',
        expectedArrival: dayjs().format('YYYY-MM-DDTHH:mm'),
        expectedDeparture: dayjs().add(3, 'hour').format('YYYY-MM-DDTHH:mm'),
      });
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to create invitation');
    } finally {
      setProcessingId(null);
    }
  };

  const handleViewPass = async (visitId) => {
    try {
      const res = await api.get(`/visits/${visitId}`);
      if (res.data.pass) setGeneratedPass(res.data.pass);
      else toast.error('Pass not available');
    } catch {
      toast.error('Failed to load visitor pass');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const { summary, pendingRequests, approvedVisitors, expectedToday, completedVisits } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Host Workspace · {user?.name}
          </h1>
          <p className="text-sm text-slate-500">
            {user?.designation || user?.department} · Review incoming requests and issue
            pre-approved QR invitations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          Pre-Approve / Invite Visitor
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Pending Requests" value={summary.pendingCount} icon={Clock} accent="amber" />
        <StatCard
          title="Approved / Active"
          value={summary.approvedCount + summary.insideCount}
          icon={QrCode}
          accent="blue"
        />
        <StatCard
          title="Expected Today"
          value={summary.expectedTodayCount}
          icon={CalendarClock}
          accent="indigo"
        />
        <StatCard
          title="Completed Visits"
          value={summary.completedCount}
          icon={CheckCircle2}
          accent="emerald"
        />
      </div>

      {/* Pending Requests */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Incoming Visitor Requests ({pendingRequests.length})
          </h2>
        </div>
        {pendingRequests.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">
            All caught up! No pending requests addressed to you.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingRequests.map((req) => (
              <div
                key={req._id}
                className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {req.visitorId?.fullName}
                    </p>
                    <span className="font-mono text-xs text-slate-400">{req.requestCode}</span>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-xs text-slate-600">
                    {req.category} · Mobile: {req.visitorId?.mobile}
                    {req.visitorId?.companyOrOrganization
                      ? ` · ${req.visitorId.companyOrOrganization}`
                      : ''}
                  </p>
                  <p className="text-xs text-slate-700">Purpose: {req.purpose}</p>
                  <p className="text-[11px] text-slate-400">
                    Expected Arrival: {formatDateTime(req.expectedArrival)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRejectTarget(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={processingId === req._id}
                    onClick={() => handleApprove(req._id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-60"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {processingId === req._id ? 'Approving...' : 'Approve & Issue Pass'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Approved & Expected Today + Completed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Approved &amp; Expected Visitors ({approvedVisitors.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {approvedVisitors.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No upcoming approved visitors.
              </p>
            ) : (
              approvedVisitors.map((v) => (
                <div key={v._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.visitorId?.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {v.purpose} · {formatDateTime(v.expectedArrival)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={v.status} />
                    <button
                      type="button"
                      onClick={() => handleViewPass(v._id)}
                      className="px-2.5 py-1 text-xs font-medium text-brand-600 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
                    >
                      QR Pass
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Completed Visits ({completedVisits.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {completedVisits.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No completed visits yet.</p>
            ) : (
              completedVisits.map((v) => (
                <div key={v._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.visitorId?.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{v.purpose}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={v.status} />
                    <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(v.updatedAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Today's Expected Schedule */}
      {expectedToday.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Today&apos;s Scheduled Visitors
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {expectedToday.map((v) => (
              <div key={v._id} className="border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{v.visitorId?.fullName}</span>
                  <StatusBadge status={v.status} />
                </div>
                <p className="text-slate-600">{v.purpose}</p>
                <p className="text-slate-400">{formatDateTime(v.expectedArrival)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pre-Approve Invitation Modal */}
      <Modal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite & Pre-Approve Visitor"
        subtitle="Generates an immediate digital QR pass for your guest"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateInvite} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={inviteForm.fullName}
                onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mobile *</label>
              <input
                type="tel"
                required
                value={inviteForm.mobile}
                onChange={(e) => setInviteForm({ ...inviteForm, mobile: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                value={inviteForm.category}
                onChange={(e) => setInviteForm({ ...inviteForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(organization?.visitorCategories || ['Guest', 'Parent', 'Interview Candidate']).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Expected Arrival
              </label>
              <input
                type="datetime-local"
                required
                value={inviteForm.expectedArrival}
                onChange={(e) => setInviteForm({ ...inviteForm, expectedArrival: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Expected Departure
              </label>
              <input
                type="datetime-local"
                required
                value={inviteForm.expectedDeparture}
                onChange={(e) =>
                  setInviteForm({ ...inviteForm, expectedDeparture: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Purpose *</label>
            <textarea
              rows={2}
              required
              value={inviteForm.purpose}
              onChange={(e) => setInviteForm({ ...inviteForm, purpose: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processingId === 'INVITE'}
              className="px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
            >
              {processingId === 'INVITE' ? 'Generating...' : 'Generate Pre-Approved Pass'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleReject}
        title="Reject Visitor Request"
        message={`Decline access request from ${rejectTarget?.visitorId?.fullName}?`}
        confirmText="Reject Request"
        loading={Boolean(processingId)}
      >
        <input
          type="text"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Optional reason for rejection..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </ConfirmDialog>

      {/* Digital QR Pass Viewer */}
      <Modal
        isOpen={Boolean(generatedPass)}
        onClose={() => setGeneratedPass(null)}
        title="Generated Visitor Digital Pass"
        maxWidth="max-w-2xl"
      >
        <DigitalPassCard pass={generatedPass} />
      </Modal>
    </div>
  );
}
