import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeImageProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeImage({ value, size = 120, className = '' }: QrCodeImageProps) {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setSrc('');
      return;
    }
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#142220',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-lg bg-white border border-[#DFE5E2] flex items-center justify-center text-[10px] font-mono text-[#52645F] ${className}`}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`QR Code ${value}`}
      width={size}
      height={size}
      className={`rounded bg-white ${className}`}
      referrerPolicy="no-referrer"
    />
  );
}
