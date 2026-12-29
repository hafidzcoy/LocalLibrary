import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="no-print bg-[#FDF6EA] dark:bg-[#2B2316] border-b border-[#EBD8B7] dark:border-[#4A3B22] px-4 py-2 text-xs text-[#7D4D12] dark:text-[#E8BC76] flex items-center justify-center gap-2">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Mode Offline aktif. Seluruh data tetap tersimpan aman di perangkat ini.</span>
    </div>
  );
}
