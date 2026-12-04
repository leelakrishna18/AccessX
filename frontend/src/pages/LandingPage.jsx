import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  Home,
  Factory,
  Lock,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';

export default function LandingPage() {
  const steps = [
    {
      step: '01',
      title: 'Scan Entrance QR',
      desc: 'Visitors scan the permanent gate QR code on their smartphone—no app install or account required.',
      icon: QrCode,
    },
    {
      step: '02',
      title: 'Host or Admin Approval',
      desc: 'The selected faculty member, resident, or admin receives an instant request and approves or rejects access.',
      icon: UserCheck,
    },
    {
      step: '03',
      title: 'Temporary QR Pass',
      desc: 'Approval issues a time-bound digital pass containing an opaque, cryptographically signed token.',
      icon: Lock,
    },
    {
      step: '04',
      title: 'Gate Validation & Exit',
      desc: 'Security scans the pass at the gate. Backend verification grants one-time entry and tracks exit.',
      icon: ScanLine,
    },
  ];

  const features = [
    {
      title: 'Real-Time Approval Workflows',
      desc: 'Hosts and administrators review visitor requests in seconds with full purpose and department context.',
      icon: CheckCircle2,
    },
    {
      title: 'Cryptographic QR Passes',
      desc: 'QR codes carry zero personal data—only opaque HMAC-derived tokens stored as SHA-256 hashes.',
      icon: QrCode,
    },
    {
      title: 'Atomic Single-Use Gate Control',
      desc: 'Prevents pass reuse, concurrent duplicate scans, expired entries, and unauthorized gate access.',
      icon: ScanLine,
    },
    {
      title: 'Live Entry & Exit Ledger',
      desc: 'Track exactly who is inside your campus or facility right now and record exits with one click.',
      icon: Clock,
    },
    {
      title: 'Automated Security Alerts',
      desc: 'Rule-based monitoring flags expired QR scans, duplicate attempts, revoked passes, and overstays.',
      icon: ShieldAlert,
    },
    {
      title: 'Analytics & CSV Compliance',
      desc: 'Live MongoDB visitor trends, peak hour distributions, searchable history, and instant CSV exports.',
      icon: FileSpreadsheet,
    },
  ];

  const orgTypes = [
    { name: 'Colleges & Universities', desc: 'Parents, guests, recruiters, and audit teams across departments.', icon: GraduationCap },
    { name: 'Apartments', desc: 'Resident-approved deliveries, technicians, and family visits.', icon: Building2 },
    { name: 'Gated Communities', desc: 'Multi-gate security verification and pre-approved guest passes.', icon: Home },
    { name: 'Corporate Offices', desc: 'Interview candidates, vendors, and client badge workflows.', icon: Users },
    { name: 'Industrial Plants', desc: 'Contractor validity windows, vehicle logging, and gate control.', icon: Factory },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 1. Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-navy-900 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-slate-900">AccessX</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 whitespace-nowrap">
            <a href="#how-it-works" className="hover:text-slate-900 transition-colors">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#organizations" className="hover:text-slate-900 transition-colors">
              Industries
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <Link
              to="/register/ramachandra-college"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <QrCode className="w-4 h-4 text-brand-600" />
              Visitor Check-In
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors whitespace-nowrap"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Section */}
      <section className="pt-16 pb-20 px-4 sm:px-6 border-b border-slate-200 bg-slate-50/70">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-xs font-medium text-brand-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              Smart Entry. Secure Spaces.
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
              Smarter Entry. Safer Spaces.
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
              Transform traditional visitor registers into intelligent digital access management with
              secure QR-based verification.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-sm transition-colors"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
              >
                Explore Features
              </a>
              <Link
                to="/register/ramachandra-college"
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                <QrCode className="w-4 h-4" />
                Open Public Entrance QR Form
              </Link>
            </div>
          </div>

          {/* 8. Hero Product Dashboard Preview */}
          <div className="lg:col-span-6">
            <div className="bg-navy-900 rounded-2xl p-2 shadow-panel border border-slate-800">
              <div className="bg-slate-50 rounded-xl overflow-hidden border border-slate-200">
                <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    <span className="ml-2 text-xs font-medium text-slate-500">
                      AccessX Command Center · Ramachandra College
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Gate Online
                  </span>
                </div>

                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white p-3 rounded-lg border border-slate-200">
                      <p className="text-[11px] text-slate-500">Inside Campus</p>
                      <p className="text-xl font-semibold text-slate-900 mt-1">18</p>
                      <p className="text-[10px] text-emerald-600 mt-0.5">Verified passes</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-slate-200">
                      <p className="text-[11px] text-slate-500">Pending Approvals</p>
                      <p className="text-xl font-semibold text-slate-900 mt-1">4</p>
                      <p className="text-[10px] text-amber-600 mt-0.5">Awaiting host</p>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-slate-200">
                      <p className="text-[11px] text-slate-500">Security Alerts</p>
                      <p className="text-xl font-semibold text-slate-900 mt-1">2</p>
                      <p className="text-[10px] text-rose-600 mt-0.5">Monitored live</p>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border border-slate-200 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                      <span>Live Gate Activity</span>
                      <span className="font-mono text-[11px] text-slate-400">GATE-01</span>
                    </div>
                    {[
                      { name: 'Arjun Verma', dept: 'CSE · Guest Lecture', badge: 'INSIDE', cls: 'bg-emerald-50 text-emerald-700' },
                      { name: 'Lakshmi Narayana', dept: 'CSE · Parent Meeting', badge: 'PENDING', cls: 'bg-amber-50 text-amber-700' },
                      { name: 'Meenakshi Iyer', dept: 'Admin · AICTE Audit', badge: 'APPROVED', cls: 'bg-blue-50 text-blue-700' },
                    ].map((row) => (
                      <div
                        key={row.name}
                        className="flex items-center justify-between py-1.5 border-t border-slate-100 text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{row.name}</p>
                          <p className="text-[11px] text-slate-500">{row.dept}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${row.cls}`}>
                          {row.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Product Introduction */}
      <section className="py-16 px-4 sm:px-6 max-w-5xl mx-auto text-center">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Replace Paper Registers with Verifiable Digital Identity
        </h2>
        <p className="mt-4 text-slate-600 leading-relaxed max-w-3xl mx-auto">
          Paper logbooks are slow, illegible, impossible to audit, and leave security personnel
          guessing who approved a visitor. AccessX connects visitors, hosts, security officers, and
          administrators in one unified workflow—reducing check-in time while enforcing strict access
          policies.
        </p>
      </section>

      {/* 4. How AccessX Works */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Workflow
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How AccessX Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.step}
                  className="bg-white border border-slate-200 rounded-xl p-6 shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-blue-50 text-brand-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400">{s.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Features */}
      <section id="features" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Capabilities
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Built for Operational Speed and Audit Clarity
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white border border-slate-200 rounded-xl p-6 shadow-card hover:border-slate-300 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-navy-900 text-blue-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Supported Organization Types */}
      <section id="organizations" className="py-16 px-4 sm:px-6 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Configurable Platform
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              One Platform Across Every Physical Space
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {orgTypes.map((o) => {
              const Icon = o.icon;
              return (
                <div
                  key={o.name}
                  className="bg-white border border-slate-200 rounded-xl p-5 shadow-card"
                >
                  <Icon className="w-6 h-6 text-brand-600" />
                  <h3 className="mt-3 text-sm font-semibold text-slate-900">{o.name}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{o.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. Security Features */}
      <section id="security" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="bg-navy-900 text-white rounded-2xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
              Security Architecture
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Zero-Trust Gate Verification by Design
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Every access decision is enforced strictly on the backend. Passes are bound to a
              single organization, expire automatically, and are invalidated atomically upon check-in.
            </p>
          </div>
          <div className="lg:col-span-5 space-y-3 text-sm">
            {[
              'SHA-256 hashed access tokens (raw tokens never stored in DB)',
              'Role-based authorization enforced on every REST endpoint',
              'Atomic single-entry updates prevent concurrent scan reuse',
              'Rate-limited public registration and gate validation APIs',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 bg-white/5 border border-white/10 rounded-lg px-4 py-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <span className="text-slate-200 text-xs sm:text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Call To Action */}
      <section className="py-16 px-4 sm:px-6 border-t border-slate-200 bg-slate-50">
        <div className="max-w-4xl mx-auto text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Ready to Experience Live Campus Access Control?
          </h2>
          <p className="text-slate-600 max-w-2xl mx-auto">
            Explore the pre-configured Ramachandra College of Engineering evaluation workspace as an
            Administrator, Security Guard, Faculty Host, or walk-in Visitor.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
            >
              Launch Role Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register/ramachandra-college"
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <QrCode className="w-4 h-4 text-brand-600" />
              Test Public Visitor QR Form
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-navy-900" />
            <span className="font-semibold text-slate-900">AccessX</span>
            <span>· Smart Entry. Secure Spaces.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-slate-900">
              Staff Portal
            </Link>
            <Link to="/register/ramachandra-college" className="hover:text-slate-900">
              Entrance Registration
            </Link>
            <span>© {new Date().getFullYear()} AccessX Platform</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
