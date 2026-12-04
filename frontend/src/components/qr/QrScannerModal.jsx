import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import Modal from '../ui/Modal';
import { formatDateTime } from '../../utils/formatters';

export default function QrScannerModal({ isOpen, onClose, gateName = 'Main Entrance Gate', onSuccess }) {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const scannerRef = useRef(null);
  const regionId = 'accessx-qr-reader';

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setResult(null);
      setManualToken('');
      setCameraError('');
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const verifyTokenOnBackend = async (tokenValue) => {
    const clean = String(tokenValue || '').trim();
    if (!clean) {
      toast.error('Enter or scan a valid QR pass token.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/passes/validate', {
        token: clean,
        gateName,
        checkIn: true,
      });
      setResult(data);
      if (data.valid) {
        toast.success('ACCESS GRANTED — Visitor checked in');
        onSuccess?.(data);
      } else {
        toast.error(`${data.banner}: ${data.reason}`);
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Verification failed.';
      setResult({
        valid: false,
        statusCode: 'ACCESS_DENIED',
        banner: 'ACCESS DENIED',
        reason: message,
      });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setResult(null);
    try {
      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          setManualToken(decodedText);
          await verifyTokenOnBackend(decodedText);
        },
        () => {
          // ignore frame read misses
        }
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        'Camera permission unavailable or no camera detected. You can paste a QR pass token below.'
      );
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    verifyTokenOnBackend(manualToken);
  };

  const renderResultBanner = () => {
    if (!result) return null;

    if (result.valid) {
      return (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-bold tracking-wide text-emerald-900">{result.banner}</p>
              <p className="text-xs text-emerald-700 mt-0.5">{result.reason}</p>
            </div>
          </div>
          {result.visitor && (
            <div className="mt-3 pt-3 border-t border-emerald-200/70 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-emerald-700">Visitor:</span>{' '}
                <span className="font-semibold text-emerald-950">{result.visitor.fullName}</span>
              </div>
              <div>
                <span className="text-emerald-700">Pass:</span>{' '}
                <span className="font-mono font-semibold text-emerald-950">
                  {result.pass?.passCode}
                </span>
              </div>
              <div>
                <span className="text-emerald-700">Host:</span>{' '}
                <span className="font-medium text-emerald-950">
                  {result.visitRequest?.hostId?.name || '—'}
                </span>
              </div>
              <div>
                <span className="text-emerald-700">Valid Until:</span>{' '}
                <span className="font-medium text-emerald-950">
                  {formatDateTime(result.pass?.validUntil)}
                </span>
              </div>
            </div>
          )}
        </div>
      );
    }

    const isWarning = ['PASS_EXPIRED', 'ALREADY_USED'].includes(result.statusCode);
    const Icon = isWarning ? AlertTriangle : result.statusCode === 'PASS_REVOKED' ? ShieldAlert : XCircle;
    const boxCls = isWarning
      ? 'border-amber-300 bg-amber-50 text-amber-900'
      : 'border-rose-300 bg-rose-50 text-rose-900';

    return (
      <div className={`mt-4 rounded-xl border p-4 ${boxCls}`}>
        <div className="flex items-center gap-3">
          <Icon className="w-7 h-7 shrink-0" />
          <div>
            <p className="text-sm font-bold tracking-wide">{result.banner}</p>
            <p className="text-xs mt-0.5 opacity-90">{result.reason}</p>
          </div>
        </div>
        {result.visitor && (
          <div className="mt-2 pt-2 border-t border-current/15 text-xs flex flex-wrap gap-4">
            <span>Visitor: {result.visitor.fullName}</span>
            {result.pass?.passCode && <span className="font-mono">Pass: {result.pass.passCode}</span>}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Scan & Validate Visitor QR Pass"
      subtitle={`Active Gate: ${gateName} · All validation decisions enforced by backend`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        {/* Camera Scanner Box */}
        <div className="border border-slate-200 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <Camera className="w-4 h-4 text-brand-600" />
              Camera QR Scanner
            </div>
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                Start Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Stop Camera
              </button>
            )}
          </div>

          <div
            id={regionId}
            className={`w-full overflow-hidden rounded-lg bg-slate-900/5 border border-dashed border-slate-300 flex items-center justify-center ${
              cameraActive ? 'min-h-[240px]' : 'h-24'
            }`}
          >
            {!cameraActive && (
              <p className="text-xs text-slate-500 px-4 text-center">
                Click &ldquo;Start Camera&rdquo; to scan a visitor&apos;s QR code pass, or enter the opaque token below.
              </p>
            )}
          </div>
          {cameraError && <p className="mt-2 text-xs text-amber-700">{cameraError}</p>}
        </div>

        {/* Manual Token Verification Fallback */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            Manual QR Token Entry (Gate Handheld / Evaluation Fallback)
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste scanned opaque QR pass token..."
                className="w-full pl-9 pr-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-navy-900 hover:bg-navy-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Validating...' : 'Validate & Check In'}
            </button>
          </div>
        </form>

        {renderResultBanner()}
      </div>
    </Modal>
  );
}
