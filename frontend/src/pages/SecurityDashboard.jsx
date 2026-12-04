import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  LogOut,
  QrCode,
  ScanLine,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import QrScannerModal from '../components/qr/QrScannerModal';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import { CardSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime, formatTime } from '../utils/formatters';

export default function SecurityDashboard() {
  const { user, organization } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [gateName, setGateName] = useState(
    user?.gateAssigned || organization?.gates?.[0]?.name || 'Main Entrance Gate'
  );
  const [exitingId, setExitingId] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incidentForm, setIncidentForm] = useState({
    title: '',
    description: '',
    severity: 'HIGH',
  });
  const [submittingIncident, setSubmittingIncident] = useState(false);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/dashboard/security');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load security console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRecordExit = async (entryLogId) => {
    setExitingId(entryLogId);
    try {
      await api.post('/access/exit', { entryLogId });
      toast.success('Visitor exit recorded');
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to record exit');
    } finally {
      setExitingId(null);
    }
  };

  const handleViewPassForVisit = async (visitId) => {
    try {
      const res = await api.get(`/visits/${visitId}`);
      if (res.data.pass) {
        setSelectedPass(res.data.pass);
      } else {
        toast.error('No pass found for this visit');
      }
    } catch {
      toast.error('Unable to load pass');
    }
  };

  const handleIncidentSubmit = async (e) => {
    e.preventDefault();
    setSubmittingIncident(true);
    try {
      await api.post('/alerts', { ...incidentForm, gateName });
      toast.success('Suspicious activity reported to administrators');
      setIncidentOpen(false);
      setIncidentForm({ title: '', description: '', severity: 'HIGH' });
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to report incident');
    } finally {
      setSubmittingIncident(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={5} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  const { summary, insideVisitors, expectedVisitors, pendingRequests, recentEntries, recentExits } =
    data;

  return (
    <div className="space-y-6">
      {/* Prominent Gate Scanner Hero Banner */}
      <div className="bg-navy-900 text-white rounded-2xl p-6 shadow-panel flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
            Security Gate Control
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold mt-1">
            Visitor Pass Verification &amp; Entry/Exit Desk
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <span>Officer: {user?.name}</span>
            <span>·</span>
            <label className="inline-flex items-center gap-1.5">
              <span>Gate:</span>
              <select
                value={gateName}
                onChange={(e) => setGateName(e.target.value)}
                className="bg-white/10 border border-white/20 rounded-md px-2 py-1 text-white text-xs focus:outline-none"
              >
                {(organization?.gates?.length
                  ? organization.gates
                  : [{ name: 'Main Entrance Gate' }, { name: 'Academic Block Gate' }]
                ).map((g) => (
                  <option key={g.name} value={g.name} className="text-slate-900">
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIncidentOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-rose-100 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-400/40 rounded-xl transition-colors"
          >
            <AlertTriangle className="w-4 h-4" />
            Report Suspicious Activity
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm sm:text-base font-semibold text-white bg-brand-600 hover:bg-brand-500 rounded-xl shadow-lg transition-colors"
          >
            <ScanLine className="w-5 h-5" />
            Scan QR Pass
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Today's Entries"
          value={summary.todayVisitorCount}
          icon={Users}
          accent="blue"
        />
        <StatCard
          title="Currently Inside"
          value={summary.currentlyInsideCount}
          icon={UserCheck}
          accent="emerald"
        />
        <StatCard
          title="Expected Visitors"
          value={summary.expectedVisitorsCount}
          icon={QrCode}
          accent="indigo"
        />
        <StatCard
          title="Pending Requests"
          value={summary.pendingRequestsCount}
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Open Alerts"
          value={summary.openAlertsCount}
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      {/* Currently Inside (Active Check-ins -> Record Exit) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Currently Inside Premises ({insideVisitors.length})
            </h2>
            <p className="text-xs text-slate-500">
              Record exit immediately when visitors leave the gate
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Visitor</th>
                <th className="px-5 py-3 font-medium">Host / Dept</th>
                <th className="px-5 py-3 font-medium">Gate &amp; Entry Time</th>
                <th className="px-5 py-3 font-medium">Expected Out</th>
                <th className="px-5 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {insideVisitors.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                    No visitors currently inside.
                  </td>
                </tr>
              ) : (
                insideVisitors.map((entry) => {
                  const isOverstay =
                    entry.visitRequestId?.expectedDeparture &&
                    new Date() > new Date(entry.visitRequestId.expectedDeparture);
                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{entry.visitorId?.fullName}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {entry.visitorId?.visitorCode} · {entry.visitorId?.mobile}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-slate-800">{entry.visitRequestId?.hostId?.name || '—'}</p>
                        <p className="text-xs text-slate-500">{entry.visitRequestId?.department}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <p>{entry.gateName}</p>
                        <p className="text-slate-500">{formatDateTime(entry.entryTime)}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className={isOverstay ? 'text-rose-600 font-semibold' : 'text-slate-700'}>
                          {formatTime(entry.visitRequestId?.expectedDeparture)}
                          {isOverstay ? ' (Overstay)' : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={exitingId === entry._id}
                          onClick={() => handleRecordExit(entry._id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors disabled:opacity-60"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          {exitingId === entry._id ? 'Recording...' : 'Record Exit'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expected Visitors & Pending Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Expected Approved Visitors ({expectedVisitors.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {expectedVisitors.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No approved visitors awaiting gate arrival.
              </p>
            ) : (
              expectedVisitors.map((v) => (
                <div key={v._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.visitorId?.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      Host: {v.hostId?.name} · {v.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={v.status} />
                    <button
                      type="button"
                      onClick={() => handleViewPassForVisit(v._id)}
                      className="px-2.5 py-1 text-xs font-medium text-brand-600 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-md"
                    >
                      Pass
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
              Pending Visitor Requests ({pendingRequests.length})
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {pendingRequests.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No pending requests.</p>
            ) : (
              pendingRequests.map((v) => (
                <div key={v._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.visitorId?.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      For {v.hostId?.name} · {v.purpose}
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Entries & Recent Exits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Recent Entries</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {recentEntries.map((log) => (
              <div key={log._id} className="px-5 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-medium text-slate-900 text-sm">{log.visitorId?.fullName}</p>
                  <p className="text-slate-500">
                    {log.gateName} · Guard: {log.entryGuardId?.name || '—'}
                  </p>
                </div>
                <span className="text-slate-500">{formatDateTime(log.entryTime)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Recent Exits</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {recentExits.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No exits recorded yet.</p>
            ) : (
              recentExits.map((log) => (
                <div key={log._id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium text-slate-900 text-sm">{log.visitorId?.fullName}</p>
                    <p className="text-slate-500">
                      Duration: {log.durationMinutes} min · Guard: {log.exitGuardId?.name || '—'}
                    </p>
                  </div>
                  <span className="text-slate-500">{formatDateTime(log.exitTime)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* QR Scanner Modal */}
      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        gateName={gateName}
        onSuccess={loadDashboard}
      />

      {/* View Expected Pass Modal */}
      <Modal
        isOpen={Boolean(selectedPass)}
        onClose={() => setSelectedPass(null)}
        title="Visitor Digital Access Pass"
        maxWidth="max-w-2xl"
      >
        <DigitalPassCard pass={selectedPass} />
      </Modal>

      {/* Report Suspicious Activity Modal */}
      <Modal
        isOpen={incidentOpen}
        onClose={() => setIncidentOpen(false)}
        title="Report Suspicious Activity"
        subtitle="Immediately notifies organization administrators"
      >
        <form onSubmit={handleIncidentSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Incident Title</label>
            <input
              type="text"
              required
              value={incidentForm.title}
              onChange={(e) => setIncidentForm({ ...incidentForm, title: e.target.value })}
              placeholder="e.g. Tailgating attempt at Main Entrance"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
            <select
              value={incidentForm.severity}
              onChange={(e) => setIncidentForm({ ...incidentForm, severity: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={incidentForm.description}
              onChange={(e) => setIncidentForm({ ...incidentForm, description: e.target.value })}
              placeholder="Provide detailed observations..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIncidentOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingIncident}
              className="px-4 py-2 text-sm font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
            >
              {submittingIncident ? 'Submitting...' : 'Submit Alert'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
