import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

export default function AlertsPage() {
  const { user } = useAuth();
  const isAdmin = ['SUPER_ADMIN', 'ORG_ADMIN'].includes(user?.role);

  const [alerts, setAlerts] = useState([]);
  const [openCount, setOpenCount] = useState(0);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [page, setPage] = useState(1);

  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({
    title: '',
    severity: 'HIGH',
    gateName: 'Main Entrance Gate',
    description: '',
  });
  const [saving, setSaving] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;
      const { data } = await api.get('/alerts', { params });
      setAlerts(data.alerts || []);
      setOpenCount(data.openCount || 0);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load security alerts.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, severityFilter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleResolve = async () => {
    if (!resolveTarget) return;
    setSaving(true);
    try {
      await api.patch(`/alerts/${resolveTarget._id}/resolve`, {
        resolutionNotes: resolutionNotes || 'Verified and resolved by administrator.',
      });
      toast.success('Security alert marked as resolved');
      setResolveTarget(null);
      setResolutionNotes('');
      await loadAlerts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to resolve alert');
    } finally {
      setSaving(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/alerts', reportForm);
      toast.success('Incident alert created');
      setReportOpen(false);
      setReportForm({
        title: '',
        severity: 'HIGH',
        gateName: 'Main Entrance Gate',
        description: '',
      });
      await loadAlerts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to report incident');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Security Alerts &amp; Rule Monitoring
          </h1>
          <p className="text-sm text-slate-500">
            Automated alerts for expired QR scans, reused passes, revoked tokens, and visitor
            overstays ({openCount} open).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Report Incident
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Alert Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="RESOLVED">RESOLVED</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Severities</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAlerts} />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No security alerts"
          description="No alerts match your current filter selection."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="divide-y divide-slate-100">
            {alerts.map((alert) => (
              <div
                key={alert._id}
                className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 hover:bg-slate-50/60"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTriangle
                      className={`w-4 h-4 ${
                        alert.status === 'OPEN' ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-sm font-semibold text-slate-900">{alert.title}</span>
                    <StatusBadge status={alert.severity} variant="severity" />
                    <StatusBadge status={alert.status} />
                  </div>
                  <p className="text-xs text-slate-600">{alert.description}</p>
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span>Type: {alert.type.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span>Gate: {alert.gateName || 'Main Entrance Gate'}</span>
                    <span>·</span>
                    <span>Time: {formatDateTime(alert.createdAt)}</span>
                    {alert.visitorId && (
                      <>
                        <span>·</span>
                        <span>
                          Visitor: {alert.visitorId.fullName} ({alert.visitorId.visitorCode})
                        </span>
                      </>
                    )}
                  </div>
                  {alert.status === 'RESOLVED' && alert.resolutionNotes && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 inline-block mt-1">
                      Resolution: {alert.resolutionNotes} (by {alert.resolvedBy?.name || 'Admin'})
                    </p>
                  )}
                </div>

                {isAdmin && alert.status === 'OPEN' && (
                  <button
                    type="button"
                    onClick={() => setResolveTarget(alert)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Resolved
                  </button>
                )}
              </div>
            ))}
          </div>
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        onConfirm={handleResolve}
        title="Resolve Security Alert"
        message={`Mark "${resolveTarget?.title}" as resolved?`}
        confirmText="Resolve Alert"
        tone="primary"
        loading={saving}
      >
        <input
          type="text"
          value={resolutionNotes}
          onChange={(e) => setResolutionNotes(e.target.value)}
          placeholder="Add resolution notes..."
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
      </ConfirmDialog>

      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report Security Incident"
      >
        <form onSubmit={handleReportSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={reportForm.title}
              onChange={(e) => setReportForm({ ...reportForm, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
              <select
                value={reportForm.severity}
                onChange={(e) => setReportForm({ ...reportForm, severity: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Gate</label>
              <input
                type="text"
                value={reportForm.gateName}
                onChange={(e) => setReportForm({ ...reportForm, gateName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
            <textarea
              rows={3}
              required
              value={reportForm.description}
              onChange={(e) => setReportForm({ ...reportForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-rose-600 rounded-lg"
            >
              Submit Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
