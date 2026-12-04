import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, UserCheck, ScanLine } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const ROLE_TABS = [
  {
    key: 'ADMIN',
    label: 'Admin Login',
    icon: ShieldCheck,
    email: 'admin@ramachandra.edu',
    pass: 'Admin@123',
    hint: 'Dr. Ramesh Babu · Organization Admin',
  },
  {
    key: 'SECURITY',
    label: 'Security Login',
    icon: ScanLine,
    email: 'guard1@ramachandra.edu',
    pass: 'Security@123',
    hint: 'Suresh Kumar · Gate Supervisor',
  },
  {
    key: 'HOST',
    label: 'Host Login',
    icon: UserCheck,
    email: 'cse.hod@ramachandra.edu',
    pass: 'Host@123',
    hint: 'Prof. Anitha Sharma · CSE HOD',
  },
];

export default function LoginPage() {
  const { login, getDefaultRoute } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('ADMIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedRole = ROLE_TABS.find((t) => t.key === activeTab);

  const handleUseDemoAccount = (tab) => {
    setActiveTab(tab.key);
    setEmail(tab.email);
    setPassword(tab.pass);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      toast.success(`Welcome back, ${data.user.name}`);
      navigate(getDefaultRoute(data.user.role), { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid credentials. Please check and try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to AccessX Home
        </Link>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-panel overflow-hidden">
          <div className="bg-navy-900 px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-base font-semibold">AccessX Staff Portal</h1>
                <p className="text-xs text-slate-400">Role-based authenticated access</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Role Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
              {ROLE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-md text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate">{tab.label.replace(' Login', '')}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@ramachandra.edu"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : `Sign In as ${selectedRole?.label.replace(' Login', '')}`}
              </button>
            </form>

            {/* Quick Evaluation Credentials */}
            <div className="pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Demo Evaluation Credentials
                </span>
              </div>
              <div className="space-y-1.5">
                {ROLE_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleUseDemoAccount(tab)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-brand-500 hover:bg-blue-50/40 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-800">{tab.hint}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {tab.email} / {tab.pass}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-brand-600">Fill</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Are you a visitor at the gate?{' '}
          <Link to="/register/ramachandra-college" className="font-medium text-brand-600 hover:underline">
            Register at the Public Entrance Form
          </Link>
        </p>
      </div>
    </div>
  );
}
