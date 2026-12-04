import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Building2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  Save,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import { ROLE_LABELS } from '../utils/formatters';

const ORG_TYPES = ['College', 'Apartment', 'Gated Community', 'Industry', 'Office'];

export default function SettingsPage() {
  const { organization, setOrganization } = useAuth();
  const [activeTab, setActiveTab] = useState('ORG'); // ORG | STAFF | ENTRANCE_QR

  const [orgForm, setOrgForm] = useState({
    name: '',
    type: 'College',
    address: '',
    contactEmail: '',
    contactPhone: '',
    departmentsText: '',
    categoriesText: '',
    defaultPassValidityMinutes: 240,
    visitingStart: '08:00',
    visitingEnd: '19:00',
    gatesText: '',
  });
  const [savingOrg, setSavingOrg] = useState(false);

  const [users, setUsers] = useState([]);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'HOST',
    department: '',
    designation: '',
    phone: '',
    gateAssigned: '',
  });
  const [savingUser, setSavingUser] = useState(false);
  const [entranceQrUrl, setEntranceQrUrl] = useState('');

  const publicRegistrationUrl = `${window.location.origin}/register/${
    organization?.slug || 'ramachandra-college'
  }`;

  const hydrateOrgForm = useCallback((org) => {
    if (!org) return;
    setOrgForm({
      name: org.name || '',
      type: org.type || 'College',
      address: org.address || '',
      contactEmail: org.contactEmail || '',
      contactPhone: org.contactPhone || '',
      departmentsText: (org.departments || []).join(', '),
      categoriesText: (org.visitorCategories || []).join(', '),
      defaultPassValidityMinutes: org.defaultPassValidityMinutes || 240,
      visitingStart: org.visitingHours?.start || '08:00',
      visitingEnd: org.visitingHours?.end || '19:00',
      gatesText: (org.gates || []).map((g) => g.name).join(', '),
    });
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const { data } = await api.get('/users');
      setUsers(data.users || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    hydrateOrgForm(organization);
    loadUsers();
  }, [organization, hydrateOrgForm, loadUsers]);

  useEffect(() => {
    QRCode.toDataURL(publicRegistrationUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0B1528', light: '#FFFFFF' },
    })
      .then(setEntranceQrUrl)
      .catch(() => {});
  }, [publicRegistrationUrl]);

  const handleSaveOrg = async (e) => {
    e.preventDefault();
    if (!organization?._id) return;
    setSavingOrg(true);
    try {
      const departments = orgForm.departmentsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const visitorCategories = orgForm.categoriesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const gates = orgForm.gatesText
        .split(',')
        .map((s, idx) => ({
          name: s.trim(),
          code: `GATE-0${idx + 1}`,
          isActive: true,
        }))
        .filter((g) => g.name);

      const { data } = await api.put(`/organizations/${organization._id}`, {
        name: orgForm.name,
        type: orgForm.type,
        address: orgForm.address,
        contactEmail: orgForm.contactEmail,
        contactPhone: orgForm.contactPhone,
        departments,
        visitorCategories,
        defaultPassValidityMinutes: Number(orgForm.defaultPassValidityMinutes),
        visitingHours: {
          start: orgForm.visitingStart,
          end: orgForm.visitingEnd,
        },
        gates,
      });

      setOrganization(data.organization);
      localStorage.setItem('accessx_org', JSON.stringify(data.organization));
      toast.success('Organization settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update settings');
    } finally {
      setSavingOrg(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await api.post('/users', newUser);
      toast.success('Staff account created');
      setAddUserOpen(false);
      setNewUser({
        name: '',
        email: '',
        password: '',
        role: 'HOST',
        department: '',
        designation: '',
        phone: '',
        gateAssigned: '',
      });
      await loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to create user');
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUser = async (userId) => {
    try {
      await api.patch(`/users/${userId}/toggle`);
      toast.success('Account status updated');
      await loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update user');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Organization Settings &amp; Entrance QR
        </h1>
        <p className="text-sm text-slate-500">
          Configure workflows, departments, security personnel, faculty/hosts, and your public gate
          QR code.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: 'ORG', label: 'Organization Config', icon: Building2 },
          { key: 'STAFF', label: 'Staff & Security Personnel', icon: Users },
          { key: 'ENTRANCE_QR', label: 'Public Entrance QR Code', icon: QrCode },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeTab === t.key
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Organization Config */}
      {activeTab === 'ORG' && (
        <form
          onSubmit={handleSaveOrg}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-card space-y-5 max-w-4xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Organization Name
              </label>
              <input
                type="text"
                required
                value={orgForm.name}
                onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Organization Type
              </label>
              <select
                value={orgForm.type}
                onChange={(e) => setOrgForm({ ...orgForm, type: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {ORG_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input
                type="text"
                value={orgForm.address}
                onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={orgForm.contactEmail}
                onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={orgForm.contactPhone}
                onChange={(e) => setOrgForm({ ...orgForm, contactPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Pass Validity (Minutes)
              </label>
              <input
                type="number"
                min={15}
                max={1440}
                value={orgForm.defaultPassValidityMinutes}
                onChange={(e) =>
                  setOrgForm({ ...orgForm, defaultPassValidityMinutes: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Visiting Start
                </label>
                <input
                  type="time"
                  value={orgForm.visitingStart}
                  onChange={(e) => setOrgForm({ ...orgForm, visitingStart: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Visiting End
                </label>
                <input
                  type="time"
                  value={orgForm.visitingEnd}
                  onChange={(e) => setOrgForm({ ...orgForm, visitingEnd: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Departments / Units (comma-separated)
              </label>
              <input
                type="text"
                value={orgForm.departmentsText}
                onChange={(e) => setOrgForm({ ...orgForm, departmentsText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Visitor Categories (comma-separated)
              </label>
              <input
                type="text"
                value={orgForm.categoriesText}
                onChange={(e) => setOrgForm({ ...orgForm, categoriesText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Entry Gates (comma-separated)
              </label>
              <input
                type="text"
                value={orgForm.gatesText}
                onChange={(e) => setOrgForm({ ...orgForm, gatesText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingOrg}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
            >
              <Save className="w-4 h-4" />
              {savingOrg ? 'Saving...' : 'Save Organization Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Staff & Security Management */}
      {activeTab === 'STAFF' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setAddUserOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Add Security / Host Account
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Name &amp; Email</th>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Department / Gate</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-700">
                        {ROLE_LABELS[u.role] || u.role}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {u.gateAssigned || u.department || '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={u.isActive ? 'ACTIVE' : 'CANCELLED'} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u._id)}
                          className="text-xs font-medium text-brand-600 hover:underline"
                        >
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Public Entrance QR Poster */}
      {activeTab === 'ENTRANCE_QR' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-card max-w-2xl">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl shrink-0">
              {entranceQrUrl && (
                <img
                  src={entranceQrUrl}
                  alt="Public Entrance QR"
                  className="w-48 h-48 object-contain bg-white p-2 rounded-lg border border-slate-200"
                />
              )}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                Permanent Gate Registration QR
              </p>
              <h2 className="text-lg font-semibold text-slate-900">{organization?.name}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Display this QR code at your security gate reception. Scanning it opens the
                mobile-first visitor registration form. Note: This QR only allows submitting a
                visit request—entry requires host approval and a temporary pass.
              </p>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-700 break-all">
                {publicRegistrationUrl}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(publicRegistrationUrl);
                    toast.success('Entrance registration URL copied');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy URL
                </button>
                {entranceQrUrl && (
                  <a
                    href={entranceQrUrl}
                    download={`${organization?.slug || 'accessx'}-entrance-qr.png`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Poster QR
                  </a>
                )}
                <Link
                  to={`/register/${organization?.slug || 'ramachandra-college'}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Entrance Form
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      <Modal
        isOpen={addUserOpen}
        onClose={() => setAddUserOpen(false)}
        title="Add Staff / Security Personnel"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role *</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="HOST">Host / Faculty / Resident</option>
                <option value="SECURITY">Security Guard</option>
                <option value="ORG_ADMIN">Organization Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {newUser.role === 'SECURITY' ? 'Assigned Gate' : 'Department'}
              </label>
              <input
                type="text"
                value={newUser.role === 'SECURITY' ? newUser.gateAssigned : newUser.department}
                onChange={(e) =>
                  setNewUser(
                    newUser.role === 'SECURITY'
                      ? { ...newUser, gateAssigned: e.target.value }
                      : { ...newUser, department: e.target.value }
                  )
                }
                placeholder={
                  newUser.role === 'SECURITY' ? 'Main Entrance Gate' : 'Computer Science'
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddUserOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingUser}
              className="px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg"
            >
              {savingUser ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
