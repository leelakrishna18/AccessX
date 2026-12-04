import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle, Download, Edit2, Eye, Plus, Search, ShieldAlert } from 'lucide-react';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

export default function VisitorsPage() {
  const { user, organization } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = ['SUPER_ADMIN', 'ORG_ADMIN'].includes(user?.role);

  const [visitors, setVisitors] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [blockedFilter, setBlockedFilter] = useState('');
  const [page, setPage] = useState(1);

  const [addModalOpen, setAddModalOpen] = useState(searchParams.get('add') === '1');
  const [editingVisitor, setEditingVisitor] = useState(null);
  const [historyVisitor, setHistoryVisitor] = useState(null);
  const [visitorVisits, setVisitorVisits] = useState([]);
  const [blockTarget, setBlockTarget] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [issuedPass, setIssuedPass] = useState(null);
  const [saving, setSaving] = useState(false);

  const [visitForm, setVisitForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    companyOrOrganization: '',
    category: 'Guest',
    vehicleNumber: '',
    department: organization?.departments?.[0] || 'Administration',
    hostId: '',
    purpose: '',
    expectedArrival: dayjs().format('YYYY-MM-DDTHH:mm'),
    expectedDeparture: dayjs().add(4, 'hour').format('YYYY-MM-DDTHH:mm'),
    preApprove: true,
  });

  const loadVisitors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 12 };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (blockedFilter !== '') params.isBlocked = blockedFilter;

      const { data } = await api.get('/visitors', { params });
      setVisitors(data.visitors || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load visitors.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, blockedFilter]);

  useEffect(() => {
    loadVisitors();
  }, [loadVisitors]);

  useEffect(() => {
    api
      .get('/users')
      .then((res) => {
        const eligible = (res.data.users || []).filter((u) =>
          ['HOST', 'ORG_ADMIN', 'SUPER_ADMIN'].includes(u.role)
        );
        setHosts(eligible);
        if (eligible[0]) {
          setVisitForm((prev) => ({
            ...prev,
            hostId: prev.hostId || eligible[0]._id,
            department: eligible[0].department || prev.department,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleCreateVisit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/visits', visitForm);
      toast.success(data.message);
      setAddModalOpen(false);
      if (data.pass) setIssuedPass(data.pass);
      await loadVisitors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register visitor');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateVisitor = async (e) => {
    e.preventDefault();
    if (!editingVisitor) return;
    setSaving(true);
    try {
      await api.put(`/visitors/${editingVisitor._id}`, editingVisitor);
      toast.success('Visitor details updated');
      setEditingVisitor(null);
      await loadVisitors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update visitor');
    } finally {
      setSaving(false);
    }
  };

  const handleViewVisitorHistory = async (visitorId) => {
    try {
      const { data } = await api.get(`/visitors/${visitorId}`);
      setHistoryVisitor(data.visitor);
      setVisitorVisits(data.visits || []);
    } catch {
      toast.error('Failed to load visitor history');
    }
  };

  const handleToggleBlock = async () => {
    if (!blockTarget) return;
    setSaving(true);
    try {
      await api.patch(`/visitors/${blockTarget._id}/block`, {
        isBlocked: !blockTarget.isBlocked,
        reason: blockReason || 'Restricted by administrator',
      });
      toast.success(blockTarget.isBlocked ? 'Visitor unblocked' : 'Visitor blocked');
      setBlockTarget(null);
      setBlockReason('');
      await loadVisitors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update block status');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'accessx-visitors-export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV exported');
    } catch {
      toast.error('CSV export failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Visitor Management</h1>
          <p className="text-sm text-slate-500">
            Maintain permanent visitor identities, review visit histories, and manage access
            restrictions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Add Visitor &amp; Visit
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, mobile, visitor ID, or company..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Categories</option>
          {(organization?.visitorCategories || ['Guest', 'Parent', 'Delivery', 'Vendor']).map(
            (c) => (
              <option key={c} value={c}>
                {c}
              </option>
            )
          )}
        </select>
        <select
          value={blockedFilter}
          onChange={(e) => {
            setBlockedFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          <option value="false">Allowed</option>
          <option value="true">Blocked Only</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadVisitors} />
      ) : visitors.length === 0 ? (
        <EmptyState
          title="No visitors found"
          description="No registered visitor profiles match your filters."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Visitor ID &amp; Name</th>
                  <th className="px-5 py-3 font-medium">Contact</th>
                  <th className="px-5 py-3 font-medium">Organization</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Visits</th>
                  <th className="px-5 py-3 font-medium">Security Status</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visitors.map((v) => (
                  <tr key={v._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{v.fullName}</p>
                      <p className="text-xs font-mono text-slate-500">{v.visitorCode}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-mono text-slate-800">{v.mobile}</p>
                      <p className="text-slate-500">{v.email || '—'}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {v.companyOrOrganization || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{v.defaultCategory}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">{v.totalVisits || 0}</td>
                    <td className="px-5 py-3.5">
                      {v.isBlocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                          <ShieldAlert className="w-3 h-3" />
                          BLOCKED
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          VERIFIED
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewVisitorHistory(v._id)}
                          className="p-1.5 text-slate-500 hover:text-brand-600 rounded-lg hover:bg-slate-100"
                          title="View History"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingVisitor({ ...v })}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                              title="Edit Visitor"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setBlockTarget(v)}
                              className={`p-1.5 rounded-lg hover:bg-slate-100 ${
                                v.isBlocked
                                  ? 'text-emerald-600 hover:text-emerald-700'
                                  : 'text-rose-600 hover:text-rose-700'
                              }`}
                              title={v.isBlocked ? 'Unblock Visitor' : 'Block Visitor'}
                            >
                              {v.isBlocked ? (
                                <CheckCircle className="w-4 h-4" />
                              ) : (
                                <Ban className="w-4 h-4" />
                              )}
                            </button>
                          </>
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

      {/* Add Visitor + Visit Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Register New Visitor & Visit"
        subtitle="Creates or updates the visitor profile and logs a visit request"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateVisit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={visitForm.fullName}
                onChange={(e) => setVisitForm({ ...visitForm, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={visitForm.mobile}
                onChange={(e) => setVisitForm({ ...visitForm, mobile: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={visitForm.email}
                onChange={(e) => setVisitForm({ ...visitForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Organization</label>
              <input
                type="text"
                value={visitForm.companyOrOrganization}
                onChange={(e) =>
                  setVisitForm({ ...visitForm, companyOrOrganization: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
              <select
                value={visitForm.category}
                onChange={(e) => setVisitForm({ ...visitForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(organization?.visitorCategories || ['Guest', 'Parent', 'Vendor']).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vehicle Number
              </label>
              <input
                type="text"
                value={visitForm.vehicleNumber}
                onChange={(e) => setVisitForm({ ...visitForm, vehicleNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm uppercase border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department *</label>
              <select
                value={visitForm.department}
                onChange={(e) => setVisitForm({ ...visitForm, department: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(organization?.departments || ['Administration']).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Person to Meet *
              </label>
              <select
                required
                value={visitForm.hostId}
                onChange={(e) => setVisitForm({ ...visitForm, hostId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {hosts.map((h) => (
                  <option key={h._id} value={h._id}>
                    {h.name} ({h.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Expected Arrival
              </label>
              <input
                type="datetime-local"
                required
                value={visitForm.expectedArrival}
                onChange={(e) => setVisitForm({ ...visitForm, expectedArrival: e.target.value })}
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
                value={visitForm.expectedDeparture}
                onChange={(e) =>
                  setVisitForm({ ...visitForm, expectedDeparture: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Purpose of Visit *
            </label>
            <textarea
              rows={2}
              required
              value={visitForm.purpose}
              onChange={(e) => setVisitForm({ ...visitForm, purpose: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={visitForm.preApprove}
                onChange={(e) => setVisitForm({ ...visitForm, preApprove: e.target.checked })}
                className="rounded border-slate-300 text-brand-600"
              />
              Approve immediately and generate QR pass
            </label>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Visitor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Visitor Modal */}
      <Modal
        isOpen={Boolean(editingVisitor)}
        onClose={() => setEditingVisitor(null)}
        title="Edit Visitor Profile"
      >
        {editingVisitor && (
          <form onSubmit={handleUpdateVisitor} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editingVisitor.fullName}
                onChange={(e) =>
                  setEditingVisitor({ ...editingVisitor, fullName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mobile</label>
              <input
                type="tel"
                required
                value={editingVisitor.mobile}
                onChange={(e) => setEditingVisitor({ ...editingVisitor, mobile: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Organization</label>
              <input
                type="text"
                value={editingVisitor.companyOrOrganization || ''}
                onChange={(e) =>
                  setEditingVisitor({
                    ...editingVisitor,
                    companyOrOrganization: e.target.value,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingVisitor(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg"
              >
                Save Changes
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Visitor History Modal */}
      <Modal
        isOpen={Boolean(historyVisitor)}
        onClose={() => setHistoryVisitor(null)}
        title={`Visit History · ${historyVisitor?.fullName}`}
        subtitle={`${historyVisitor?.visitorCode} · ${historyVisitor?.mobile}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {visitorVisits.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No visits recorded.</p>
          ) : (
            visitorVisits.map((visit) => (
              <div key={visit._id} className="border border-slate-200 rounded-lg p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-medium text-slate-900">{visit.requestCode}</span>
                  <StatusBadge status={visit.status} />
                </div>
                <p className="mt-1 text-slate-700">{visit.purpose}</p>
                <p className="mt-1 text-slate-500">
                  Host: {visit.hostId?.name} ({visit.department}) · {formatDateTime(visit.createdAt)}
                </p>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Block / Unblock Dialog */}
      <ConfirmDialog
        isOpen={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={handleToggleBlock}
        title={blockTarget?.isBlocked ? 'Remove Visitor Block' : 'Block Visitor'}
        message={
          blockTarget?.isBlocked
            ? `Allow ${blockTarget?.fullName} to register for future visits?`
            : `Block ${blockTarget?.fullName} from future gate registration and entry?`
        }
        confirmText={blockTarget?.isBlocked ? 'Unblock' : 'Block Visitor'}
        tone={blockTarget?.isBlocked ? 'primary' : 'danger'}
        loading={saving}
      >
        {!blockTarget?.isBlocked && (
          <input
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Reason for blocking..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        )}
      </ConfirmDialog>

      <Modal
        isOpen={Boolean(issuedPass)}
        onClose={() => setIssuedPass(null)}
        title="Visitor Digital QR Pass"
        maxWidth="max-w-2xl"
      >
        <DigitalPassCard pass={issuedPass} />
      </Modal>
    </div>
  );
}
