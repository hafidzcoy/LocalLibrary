import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw, X } from 'lucide-react';

interface CameraScannerProps {
  active: boolean;
  onScan: (decodedText: string) => void;
  onClose?: () => void;
  hintText?: string;
}

export function CameraScanner({ active, onScan, onClose, hintText = 'Arahkan kamera ke barcode atau QR code' }: CameraScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ text: string; time: number }>({ text: '', time: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [status, setStatus] = useState<'idle' | 'starting' | 'running' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  useEffect(() => {
    if (!active) {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
      setStatus('idle');
      return;
    }

    let cancelled = false;
    const elementId = 'pustaka-qr-reader';

    async function start() {
      setStatus('starting');
      setErrorMsg('');

      try {
        if (scannerRef.current?.isScanning) {
          await scannerRef.current.stop().catch(() => {});
        }
        const instance = new Html5Qrcode(elementId);
        scannerRef.current = instance;

        await instance.start(
          { facingMode },
          {
            fps: 10,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const w = Math.min(Math.floor(viewfinderWidth * 0.78), 320);
              const h = Math.min(Math.floor(viewfinderHeight * 0.62), 210);
              return { width: Math.max(w, 160), height: Math.max(h, 120) };
            },
            aspectRatio: 1.333,
          },
          (decodedText) => {
            const now = Date.now();
            // Deduplicate rapid repeated scans of the exact same code within 1.8s
            if (lastScanRef.current.text === decodedText && now - lastScanRef.current.time < 1800) {
              return;
            }
            lastScanRef.current = { text: decodedText, time: now };
            onScanRef.current(decodedText.trim());
          },
          () => {
            // Ignore routine frame decode misses
          }
        );

        if (!cancelled) {
          setStatus('running');
        } else {
          await instance.stop().catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        const raw = err instanceof Error ? err.message : String(err);
        if (raw.toLowerCase().includes('permission') || raw.toLowerCase().includes('notallowed')) {
          setErrorMsg('Izin kamera ditolak. Aktifkan izin kamera pada peramban, atau masukkan kode secara manual.');
        } else if (raw.toLowerCase().includes('notfound') || raw.toLowerCase().includes('no camera')) {
          setErrorMsg('Kamera tidak terdeteksi di perangkat ini. Anda tetap dapat mengetik kode atau memakai scanner USB.');
        } else {
          setErrorMsg('Kamera belum dapat diakses. Anda dapat memasukkan kode barcode atau QR secara manual di bawah.');
        }
        setStatus('error');
      }
    }

    start();

    return () => {
      cancelled = true;
      const inst = scannerRef.current;
      if (inst) {
        if (inst.isScanning) {
          inst.stop().catch(() => {}).finally(() => {
            try {
              inst.clear();
            } catch {
              // ignore
            }
          });
        }
      }
    };
  }, [active, facingMode]);

  if (!active) return null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#111917] border border-[#263330]">
      <div id="pustaka-qr-reader" className="w-full min-h-[250px] sm:min-h-[290px]" />

      {/* Subtle corner reticle overlay when running */}
      {status === 'running' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
          <div className="relative h-40 w-64 max-w-[82%] rounded-xl">
            <span className="absolute left-0 top-0 h-5 w-5 border-l-2 border-t-2 border-[#74C1B4] rounded-tl-md" />
            <span className="absolute right-0 top-0 h-5 w-5 border-r-2 border-t-2 border-[#74C1B4] rounded-tr-md" />
            <span className="absolute left-0 bottom-0 h-5 w-5 border-l-2 border-b-2 border-[#74C1B4] rounded-bl-md" />
            <span className="absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 border-[#74C1B4] rounded-br-md" />
          </div>
          <p className="mt-4 rounded-lg bg-black/60 px-3 py-1.5 text-xs text-white/90 text-center">
            {hintText}
          </p>
        </div>
      )}

      {/* Starting state */}
      {status === 'starting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111917] text-[#CFE0DC] gap-2 p-6">
          <Camera className="h-7 w-7 opacity-80" />
          <p className="text-sm">Menyiapkan kamera smartphone...</p>
        </div>
      )}

      {/* Error state */}
      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#111917] text-[#E7EFEC] gap-3 p-6 text-center">
          <CameraOff className="h-8 w-8 text-[#DF7872]" />
          <p className="text-sm max-w-xs leading-relaxed text-[#C4D3CF]">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            className="min-h-[40px] rounded-xl bg-white/10 px-4 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors"
          >
            Coba Kamera Lain
          </button>
        </div>
      )}

      {/* Minimal top-right camera controls */}
      <div className="absolute right-3 top-3 flex items-center gap-2 z-10">
        <button
          type="button"
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          title="Ganti kamera depan/belakang"
          className="h-10 w-10 rounded-xl bg-black/55 text-white flex items-center justify-center hover:bg-black/75 transition-colors backdrop-blur-sm"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Tutup kamera"
            className="h-10 w-10 rounded-xl bg-black/55 text-white flex items-center justify-center hover:bg-black/75 transition-colors backdrop-blur-sm"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
