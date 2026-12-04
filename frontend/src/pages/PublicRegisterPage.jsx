import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import api from '../services/api';
import DigitalPassCard from '../components/pass/DigitalPassCard';
import StatusBadge from '../components/ui/StatusBadge';
import { formatDateTime } from '../utils/formatters';

export default function PublicRegisterPage() {
  const { orgSlug } = useParams();
  const slug = orgSlug || 'ramachandra-college';

  const [org, setOrg] = useState(null);
  const [hosts, setHosts] = useState([]);
  const [loadingOrg, setLoadingOrg] = useState(true);
  const [mode, setMode] = useState('REGISTER'); // REGISTER | TRACK

  const [form, setForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    companyOrOrganization: '',
    category: 'Guest',
    vehicleNumber: '',
    department: '',
    hostId: '',
    purpose: '',
    expectedArrival: dayjs().format('YYYY-MM-DDTHH:mm'),
    expectedDeparture: dayjs().add(3, 'hour').format('YYYY-MM-DDTHH:mm'),
    privacyConsentAccepted: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const [claimSecret, setClaimSecret] = useState('');
  const [trackedVisit, setTrackedVisit] = useState(null);
  const [trackedPass, setTrackedPass] = useState(null);

  // Manual Lookup state
  const [lookupCode, setLookupCode] = useState('');
  const [lookupMobile, setLookupMobile] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);

  useEffect(() => {
    async function loadConfig() {
      setLoadingOrg(true);
      try {
        const { data } = await api.get(`/public/organization/${slug}`);
        setOrg(data.organization);
        setHosts(data.hosts || []);
        const defaultDept = data.organization?.departments?.[0] || '';
        setForm((prev) => ({
          ...prev,
          department: defaultDept,
          category: data.organization?.visitorCategories?.[0] || 'Guest',
        }));
      } catch {
        toast.error('Failed to load organization entrance configuration.');
      } finally {
        setLoadingOrg(false);
      }
    }
    loadConfig();
  }, [slug]);

  const filteredHosts = form.department
    ? hosts.filter((h) => !h.department || h.department === form.department)
    : hosts;

  const refreshSubmittedStatus = useCallback(async (reqCode, secret, phone) => {
    try {
      const params = secret ? { claimSecret: secret } : { mobile: phone };
      const { data } = await api.get(`/public/visits/${reqCode}`, { params });
      setTrackedVisit(data.visit);
      setTrackedPass(data.pass);
    } catch {
      // ignore polling error
    }
  }, []);

  useEffect(() => {
    if (!submittedRequest?.requestCode || !claimSecret) return undefined;
    const timer = setInterval(() => {
      refreshSubmittedStatus(submittedRequest.requestCode, claimSecret);
    }, 8000);
    return () => clearInterval(timer);
  }, [submittedRequest, claimSecret, refreshSubmittedStatus]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.privacyConsentAccepted) {
      toast.error('Please accept the visitor privacy notice to proceed.');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post('/public/register', {
        ...form,
        organizationSlug: slug,
      });
      setSubmittedRequest(data.request);
      setClaimSecret(data.claimSecret);
      setTrackedVisit({
        requestCode: data.request.requestCode,
        status: data.request.status,
        department: data.request.department,
        purpose: data.request.purpose,
        expectedArrival: data.request.expectedArrival,
        expectedDeparture: data.request.expectedDeparture,
      });
      setTrackedPass(null);
      toast.success('Visit request submitted! Waiting for host approval.');
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to submit request.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    setLookupLoading(true);
    try {
      const { data } = await api.get(`/public/visits/${lookupCode.trim().toUpperCase()}`, {
        params: { mobile: lookupMobile.trim() },
      });
      setTrackedVisit(data.visit);
      setTrackedPass(data.pass);
      setSubmittedRequest({ requestCode: data.visit.requestCode });
      toast.success('Visit record retrieved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Visit request not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  if (loadingOrg) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-8 animate-pulse space-y-4">
          <div className="h-6 w-56 bg-slate-200 rounded" />
          <div className="h-4 w-72 bg-slate-100 rounded" />
          <div className="h-48 bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Organization Header */}
        <div className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 shadow-panel">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-widest text-blue-300 font-semibold">
                  AccessX Public Entrance Gate
                </p>
                <h1 className="text-lg sm:text-xl font-semibold text-white">
                  {org?.name || 'Organization Visitor Registration'}
                </h1>
                <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {org?.type} · Visiting Hours: {org?.visitingHours?.start || '08:00'} –{' '}
                  {org?.visitingHours?.end || '19:00'}
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="text-xs font-medium text-blue-300 hover:text-white whitespace-nowrap"
            >
              Staff Login
            </Link>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-white border border-slate-200 rounded-xl shadow-card">
          <button
            type="button"
            onClick={() => setMode('REGISTER')}
            className={`py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-colors ${
              mode === 'REGISTER'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Visitor Registration
          </button>
          <button
            type="button"
            onClick={() => setMode('TRACK')}
            className={`py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-colors ${
              mode === 'TRACK'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Check Request & QR Pass
          </button>
        </div>

        {/* Registration Submitted / Live Status & Pass View */}
        {submittedRequest && trackedVisit ? (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider">Request ID</p>
                  <p className="font-mono text-lg font-bold text-slate-900">
                    {trackedVisit.requestCode}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={trackedVisit.status} />
                  <button
                    type="button"
                    onClick={() =>
                      refreshSubmittedStatus(
                        trackedVisit.requestCode,
                        claimSecret,
                        lookupMobile || form.mobile
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>
              </div>

              {trackedVisit.status === 'PENDING' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-amber-900">
                    <p className="font-semibold">Approval Pending</p>
                    <p className="mt-0.5 text-amber-800">
                      This entrance QR is only for registration and does not grant entry on its own.
                      Your digital QR pass will appear automatically here once approved.
                    </p>
                  </div>
                </div>
              )}

              {trackedVisit.status === 'REJECTED' && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-rose-900">
                    <p className="font-semibold">Request Declined</p>
                    <p className="mt-0.5 text-rose-800">
                      {trackedVisit.rejectionReason || 'The host or administrator declined this request.'}
                    </p>
                  </div>
                </div>
              )}

              {trackedVisit.status === 'APPROVED' && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-emerald-900">
                    <p className="font-semibold">Request Approved — Digital QR Pass Ready</p>
                    <p className="mt-0.5 text-emerald-800">
                      Present the QR pass below to security personnel at the entrance gate.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">Department:</span>{' '}
                  <span className="font-medium text-slate-900">{trackedVisit.department}</span>
                </div>
                <div>
                  <span className="text-slate-500">Expected Arrival:</span>{' '}
                  <span className="font-medium text-slate-900">
                    {formatDateTime(trackedVisit.expectedArrival)}
                  </span>
                </div>
              </div>
            </div>

            {trackedPass && <DigitalPassCard pass={trackedPass} />}

            <button
              type="button"
              onClick={() => {
                setSubmittedRequest(null);
                setTrackedVisit(null);
                setTrackedPass(null);
                setClaimSecret('');
              }}
              className="w-full py-2.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Submit Another Request
            </button>
          </div>
        ) : mode === 'TRACK' ? (
          <form
            onSubmit={handleLookup}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Track Existing Visit Request
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your Request ID (e.g. REQ-2026-0001) and registered mobile number.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Request ID</label>
                <input
                  type="text"
                  required
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="REQ-2026-XXXX"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={lookupMobile}
                  onChange={(e) => setLookupMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
            >
              <Search className="w-4 h-4" />
              {lookupLoading ? 'Searching...' : 'Check Request Status'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-card space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">Visitor Entry Request</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Complete your visit details to notify your host and receive an approval-based QR
                pass.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Kiranmai Devi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="visitor@company.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Your Organization / Affiliation
                </label>
                <input
                  type="text"
                  value={form.companyOrOrganization}
                  onChange={(e) => setForm({ ...form, companyOrOrganization: e.target.value })}
                  placeholder="Company, Parent, or Institution"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Visitor Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {(org?.visitorCategories || ['Guest']).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Vehicle Number (Optional)
                </label>
                <input
                  type="text"
                  value={form.vehicleNumber}
                  onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                  placeholder="e.g. AP37CD4421"
                  className="w-full px-3 py-2 text-sm uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Department *
                </label>
                <select
                  required
                  value={form.department}
                  onChange={(e) =>
                    setForm({ ...form, department: e.target.value, hostId: '' })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {(org?.departments || []).map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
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
                  value={form.hostId}
                  onChange={(e) => setForm({ ...form, hostId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="">Select faculty / host...</option>
                  {(filteredHosts.length ? filteredHosts : hosts).map((h) => (
                    <option key={h._id} value={h._id}>
                      {h.name} {h.designation ? `(${h.designation})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Arrival *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.expectedArrival}
                  onChange={(e) => setForm({ ...form, expectedArrival: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Departure *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={form.expectedDeparture}
                  onChange={(e) => setForm({ ...form, expectedDeparture: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purpose of Visit *
              </label>
              <textarea
                rows={3}
                required
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="Briefly describe the reason for your visit..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            {/* Privacy & Consent Notice */}
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.privacyConsentAccepted}
                onChange={(e) => setForm({ ...form, privacyConsentAccepted: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs text-slate-600 leading-relaxed">
                <strong>Visitor Privacy Notice:</strong> I consent to {org?.name || 'the organization'}{' '}
                collecting my name, contact number, and visit metadata solely for campus access
                verification, security auditing, and entry/exit logging. No biometric or Aadhaar
                data is collected.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors disabled:opacity-60"
            >
              {submitting ? 'Submitting Request...' : 'Submit Visit Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
