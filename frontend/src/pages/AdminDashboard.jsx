import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  Clock,
  Download,
  QrCode,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import { CardSkeleton, TableSkeleton } from '../components/ui/LoadingSkeleton';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

const PIE_COLORS = ['#2563EB', '#0F172A', '#059669', '#D97706', '#6366F1', '#DC2626', '#64748B'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/dashboard/admin');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickApprove = async (visitId) => {
    setActionId(visitId);
    try {
      await api.patch(`/visits/${visitId}/approve`);
      toast.success('Visit approved and QR pass generated');
      await loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve');
    } finally {
      setActionId(null);
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/reports/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'accessx-visitor-report.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Visitor report exported');
    } catch {
      toast.error('Unable to export report');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={6} />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  const { summary, charts, recentVisitors, pendingApprovalsList, recentAlerts } = data;

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Operations Overview</h1>
          <p className="text-sm text-slate-500">
            Real-time visitor telemetry, gate traffic, and security posture from MongoDB.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/visitors?add=1"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Register Visitor
          </Link>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <QrCode className="w-4 h-4 text-brand-600" />
            Entrance QR
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 6 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Visitors Today"
          value={summary.totalVisitorsToday}
          subtitle="Requests logged today"
          icon={Users}
          accent="blue"
        />
        <StatCard
          title="Currently Inside"
          value={summary.currentlyInside}
          subtitle="Active on premises"
          icon={UserCheck}
          accent="emerald"
        />
        <StatCard
          title="Pending Approvals"
          value={summary.pendingApprovals}
          subtitle="Awaiting host/admin"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Approved Passes"
          value={summary.approvedVisitors}
          subtitle="Ready at gate"
          icon={CheckCircle2}
          accent="indigo"
        />
        <StatCard
          title="Rejected Requests"
          value={summary.rejectedRequests}
          subtitle="Total declined"
          icon={XCircle}
          accent="slate"
        />
        <StatCard
          title="Security Alerts"
          value={summary.securityAlerts}
          subtitle="Open incidents"
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Weekly Visitor Statistics</h2>
            <p className="text-xs text-slate-500">Total, approved, and rejected requests over the last 7 days</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.weeklyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" name="Total Requests" fill="#0B1528" radius={[4, 4, 0, 0]} />
                <Bar dataKey="approved" name="Approved" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="rejected" name="Rejected" fill="#E11D48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Visitor Categories</h2>
            <p className="text-xs text-slate-500">Distribution across all recorded visits</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.visitorCategories}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={2}
                >
                  {charts.visitorCategories.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Daily Visitor Traffic</h2>
            <p className="text-xs text-slate-500">Hourly gate check-ins today</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.dailyTraffic}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="visitors"
                  name="Entries"
                  stroke="#2563EB"
                  fill="#DBEAFE"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Entry &amp; Exit Trends</h2>
            <p className="text-xs text-slate-500">7-day check-ins vs check-outs</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.entryExitTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="entries" name="Entries" stroke="#2563EB" strokeWidth={2} />
                <Line type="monotone" dataKey="exits" name="Exits" stroke="#059669" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Peak Visiting Hours</h2>
            <p className="text-xs text-slate-500">Historical entry volume by hour</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.peakVisitingHours}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="visits" name="Visits" fill="#0F172A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Visitors */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recent Visitors</h2>
            <Link to="/history" className="text-xs font-medium text-brand-600 hover:underline">
              View history
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentVisitors.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">No recent visits recorded.</p>
            ) : (
              recentVisitors.map((v) => (
                <div key={v._id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {v.visitorId?.fullName || 'Visitor'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {v.department} · Host: {v.hostId?.name || '—'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusBadge status={v.status} />
                    <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(v.createdAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Approvals & Security Alerts */}
        <div className="lg:col-span-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Pending Approvals</h2>
              <Link to="/approvals" className="text-xs font-medium text-brand-600 hover:underline">
                Manage all
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingApprovalsList.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 text-center">No pending approvals.</p>
              ) : (
                pendingApprovalsList.map((p) => (
                  <div key={p._id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {p.visitorId?.fullName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        To meet {p.hostId?.name} · {p.purpose}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={actionId === p._id}
                      onClick={() => handleQuickApprove(p._id)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg shrink-0 disabled:opacity-60"
                    >
                      {actionId === p._id ? 'Approving...' : 'Approve'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Recent Security Alerts</h2>
              <Link to="/alerts" className="text-xs font-medium text-brand-600 hover:underline">
                View alerts
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {recentAlerts.length === 0 ? (
                <p className="p-5 text-xs text-slate-500 text-center">No recent security alerts.</p>
              ) : (
                recentAlerts.map((a) => (
                  <div key={a._id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{a.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{a.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={a.severity} variant="severity" />
                      <StatusBadge status={a.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
