import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, QrCode, Search, ShieldOff, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

const STATUS_TABS = ['PENDING', 'APPROVED', 'REJECTED', 'INSIDE', 'ALL'];

export default function ApprovalsPage() {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [visits, setVisits] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedVisit, setSelectedVisit] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadVisits = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 12 };
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get('/visits', { params });
      setVisits(data.visits || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load visit requests.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page]);

  useEffect(() => {
    loadVisits();
  }, [loadVisits]);

  const handleApprove = async (visitId) => {
    setBusyId(visitId);
    try {
      const { data } = await api.patch(`/visits/${visitId}/approve`);
      toast.success('Request approved and QR pass generated');
      setSelectedPass(data.pass);
      await loadVisits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve request');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget._id);
    try {
      await api.patch(`/visits/${rejectTarget._id}/reject`, {
        reason: rejectReason || 'Declined during approval review.',
      });
      toast.success('Visit request rejected');
      setRejectTarget(null);
      setRejectReason('');
      await loadVisits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenDetails = async (visitId) => {
    try {
      const { data } = await api.get(`/visits/${visitId}`);
      setSelectedVisit(data.visit);
      if (data.pass) setSelectedPass(data.pass);
    } catch {
      toast.error('Failed to fetch visit details');
    }
  };

  const handleRevokePass = async (passId) => {
    try {
      await api.post(`/passes/${passId}/revoke`, { reason: 'Revoked from Approval Management' });
      toast.success('Access pass revoked');
      setSelectedPass(null);
      await loadVisits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to revoke pass');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Approval Management</h1>
          <p className="text-sm text-slate-500">
            Review incoming visitor access requests, issue temporary QR passes, or decline entry.
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === tab
                  ? 'bg-navy-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search visitor, phone, request ID..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadVisits} />
      ) : visits.length === 0 ? (
        <EmptyState
          title="No visit requests found"
          description="Try changing the status filter or search query."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Visitor &amp; Phone</th>
                  <th className="px-5 py-3 font-medium">Person to Meet</th>
                  <th className="px-5 py-3 font-medium">Purpose</th>
                  <th className="px-5 py-3 font-medium">Arrival / Request</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visits.map((v) => (
                  <tr key={v._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{v.visitorId?.fullName}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {v.visitorId?.mobile} · {v.requestCode}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-800">{v.hostId?.name || '—'}</p>
                      <p className="text-xs text-slate-500">{v.department}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-xs">
                      <p className="text-xs text-slate-700 line-clamp-2">{v.purpose}</p>
                      <span className="text-[11px] text-slate-400">{v.category}</span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      <p>{formatDateTime(v.expectedArrival)}</p>
                      <p className="text-slate-400">Req: {formatDateTime(v.createdAt)}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={v.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {v.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === v._id}
                              onClick={() => handleApprove(v._id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectTarget(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {v.pass && (
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(v._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-brand-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Pass
                          </button>
                        )}
                        {!v.pass && (
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(v._id)}
                            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Reject Dialog */}
      <ConfirmDialog
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleReject}
        title="Reject Visit Request"
        message={`Reject request ${rejectTarget?.requestCode} from ${rejectTarget?.visitorId?.fullName}?`}
        confirmText="Reject"
        loading={Boolean(busyId)}
      >
        <input
          type="text"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Reason for rejection..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </ConfirmDialog>

      {/* Details & Pass Modal */}
      <Modal
        isOpen={Boolean(selectedVisit || selectedPass)}
        onClose={() => {
          setSelectedVisit(null);
          setSelectedPass(null);
        }}
        title={selectedPass ? 'Digital Visitor Pass & Details' : 'Visit Request Details'}
        maxWidth="max-w-2xl"
      >
        {selectedPass ? (
          <div className="space-y-4">
            <DigitalPassCard pass={selectedPass} />
            {!selectedPass.isRevoked && selectedPass.passStatus === 'ACTIVE' && (
              <div className="pt-2 border-t border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRevokePass(selectedPass._id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  Revoke This Pass
                </button>
              </div>
            )}
          </div>
        ) : (
          selectedVisit && (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-slate-500">
                  {selectedVisit.requestCode}
                </span>
                <StatusBadge status={selectedVisit.status} />
              </div>
              <p>
                <strong>Visitor:</strong> {selectedVisit.visitorId?.fullName} (
                {selectedVisit.visitorId?.mobile})
              </p>
              <p>
                <strong>Host:</strong> {selectedVisit.hostId?.name} ({selectedVisit.department})
              </p>
              <p>
                <strong>Purpose:</strong> {selectedVisit.purpose}
              </p>
              {selectedVisit.rejectionReason && (
                <p className="text-rose-700">
                  <strong>Rejection Reason:</strong> {selectedVisit.rejectionReason}
                </p>
              )}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
