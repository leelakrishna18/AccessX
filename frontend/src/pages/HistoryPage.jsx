import { useCallback, useEffect, useState } from 'react';
import { Download, QrCode, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/ui/StatusBadge';
import Pagination from '../components/ui/Pagination';
import Modal from '../components/ui/Modal';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import { TableSkeleton } from '../components/ui/LoadingSkeleton';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import { formatDateTime } from '../utils/formatters';

export default function HistoryPage() {
  const { organization } = useAuth();
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedPass, setSelectedPass] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      if (category) params.category = category;
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;

      const { data } = await api.get('/reports/visitors', { params });
      setRecords(data.records || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load visitor history.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status, category, fromDate, toDate]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleExport = async () => {
    try {
      const res = await api.get('/reports/export', {
        params: { search, status, category, fromDate, toDate },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'accessx-visitor-history.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Visitor history exported to CSV');
    } catch {
      toast.error('CSV export failed');
    }
  };

  const handleViewPass = async (visitId) => {
    try {
      const { data } = await api.get(`/visits/${visitId}`);
      if (data.pass) setSelectedPass(data.pass);
      else toast.error('No digital pass generated for this record');
    } catch {
      toast.error('Failed to load pass');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Visitor History &amp; Audit Log</h1>
          <p className="text-sm text-slate-500">
            Searchable entry/exit records across departments, dates, and visitor categories.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
        >
          <Download className="w-4 h-4" />
          Export Filtered CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, ID, purpose..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">All Statuses</option>
          {['PENDING', 'APPROVED', 'INSIDE', 'COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED'].map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            )
          )}
        </select>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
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
        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          aria-label="From date"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          aria-label="To date"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadHistory} />
      ) : records.length === 0 ? (
        <EmptyState
          title="No visitor history matching filters"
          description="Adjust your date range, status, or search term."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Visitor ID</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Org / Dept</th>
                  <th className="px-4 py-3 font-medium">Purpose</th>
                  <th className="px-4 py-3 font-medium">Entry Time</th>
                  <th className="px-4 py-3 font-medium">Exit Time</th>
                  <th className="px-4 py-3 font-medium">Host</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Pass</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {r.visitorCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.visitorName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{r.phone}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="text-slate-800">{r.department}</p>
                      <p className="text-slate-400">{r.companyOrOrganization}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-[200px] truncate">
                      {r.purpose}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(r.entryTime)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(r.exitTime)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.hostName}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {['APPROVED', 'INSIDE', 'COMPLETED', 'EXPIRED'].includes(r.status) ? (
                        <button
                          type="button"
                          onClick={() => handleViewPass(r._id)}
                          className="p-1.5 text-brand-600 hover:bg-blue-50 rounded-lg"
                          title="View Digital Pass"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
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

      <Modal
        isOpen={Boolean(selectedPass)}
        onClose={() => setSelectedPass(null)}
        title="Visitor Digital Pass"
        maxWidth="max-w-2xl"
      >
        <DigitalPassCard pass={selectedPass} />
      </Modal>
    </div>
  );
}
