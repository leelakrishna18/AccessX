import { Check, Copy, Download, Printer, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import StatusBadge from '../ui/StatusBadge';
import { formatDateTime } from '../../utils/formatters';

export default function DigitalPassCard({ pass, showActions = true }) {
  const [copied, setCopied] = useState(false);

  if (!pass) return null;

  const visitor = pass.visitor || {};
  const visit = pass.visitRequest || {};
  const org = visit.organization || {};
  const host = visit.host || {};

  const handleCopyToken = async () => {
    if (!pass.token) return;
    try {
      await navigator.clipboard.writeText(pass.token);
      setCopied(true);
      toast.success('Opaque pass token copied for gate verification');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy token');
    }
  };

  const handleDownloadQr = () => {
    if (!pass.qrCodeDataUrl) return;
    const link = document.createElement('a');
    link.href = pass.qrCodeDataUrl;
    link.download = `${pass.passCode || 'accessx-pass'}.png`;
    link.click();
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <div className="printable-pass bg-white border border-slate-200 rounded-xl overflow-hidden shadow-card">
        {/* Top Navy Header */}
        <div className="bg-navy-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-blue-300">
                ACCESSX VISITOR PASS
              </p>
              <p className="text-sm font-medium text-white">
                {org.name || 'Authorized Organization'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-400 uppercase tracking-wider">Pass Code</p>
            <p className="font-mono text-sm font-semibold text-white">{pass.passCode}</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider">Visitor Name</p>
                <p className="text-lg font-semibold text-slate-900">{visitor.fullName || '—'}</p>
              </div>
              <StatusBadge status={pass.passStatus || 'ACTIVE'} />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
              <div>
                <p className="text-xs text-slate-500">Visitor ID</p>
                <p className="font-mono font-medium text-slate-900">
                  {visitor.visitorCode || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-slate-900">{visit.category || 'Guest'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Person to Meet</p>
                <p className="font-medium text-slate-900">{host.name || '—'}</p>
                {visit.department && (
                  <p className="text-xs text-slate-500">{visit.department}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Gate</p>
                <p className="font-medium text-slate-900">
                  {visit.gateName || 'Main Entrance Gate'}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">Purpose of Visit</p>
              <p className="text-sm text-slate-800 mt-0.5">{visit.purpose || '—'}</p>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <p className="text-slate-500">Valid From</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {formatDateTime(pass.validFrom)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Valid Until</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {formatDateTime(pass.validUntil)}
                </p>
              </div>
            </div>
          </div>

          {/* QR Code Panel */}
          <div className="md:col-span-5 flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-4">
            {pass.qrCodeDataUrl ? (
              <>
                <img
                  src={pass.qrCodeDataUrl}
                  alt={`QR Pass ${pass.passCode}`}
                  className="w-44 h-44 object-contain rounded-lg bg-white p-2 border border-slate-200"
                />
                <p className="mt-2.5 text-[11px] text-slate-500 text-center">
                  Present this QR code at the security gate for one-time entry verification.
                </p>
              </>
            ) : (
              <div className="py-10 text-center text-xs text-rose-600 font-medium">
                QR code unavailable ({pass.passStatus})
              </div>
            )}
          </div>
        </div>
      </div>

      {showActions && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-1">
          {pass.token && (
            <button
              type="button"
              onClick={handleCopyToken}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Token Copied' : 'Copy QR Token'}
            </button>
          )}
          <div className="flex items-center gap-2 ml-auto">
            {pass.qrCodeDataUrl && (
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Pass
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
