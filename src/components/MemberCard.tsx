import React from 'react';
import type { LibrarySettings, Member } from '../types/library';
import { formatDateID } from '../utils/dateUtils';
import { BarcodeSvg } from './BarcodeSvg';
import { LibraryLogo } from './LibraryLogo';
import { QrCodeImage } from './QrCodeImage';

interface MemberCardProps {
  member: Member;
  settings: LibrarySettings;
  compact?: boolean;
}

export function MemberCard({ member, settings, compact = false }: MemberCardProps) {
  const initials = member.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`member-card-print relative overflow-hidden rounded-2xl bg-white text-[#1A2623] border border-[#CFD9D5] flex flex-col justify-between ${
        compact ? 'w-full aspect-[85.6/54]' : 'w-full max-w-[380px] aspect-[85.6/54]'
      }`}
      style={{
        boxShadow: '0 8px 24px -12px rgba(26, 38, 35, 0.14)',
      }}
    >
      {/* Top serene header band */}
      <div className="bg-[#2E6B62] text-white px-4 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <LibraryLogo
            logoDataUrl={settings.logoDataUrl}
            logoPreset={settings.logoPreset}
            size="sm"
            inverted
            alt={settings.libraryName}
          />
          <div className="min-w-0">
            <p className="font-display text-[13px] font-semibold leading-tight truncate">
              {settings.libraryName}
            </p>
            <p className="text-[9.5px] text-white/80 leading-tight truncate">
              Kartu Anggota Perpustakaan
            </p>
          </div>
        </div>
        <span className="font-mono text-[9px] text-white/90 whitespace-nowrap shrink-0">
          s.d. {formatDateID(member.validUntil, 'MM/yy')}
        </span>
      </div>

      {/* Middle member identity */}
      <div className="flex-1 px-4 pt-2.5 pb-1 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#E3EEEC] text-[#2E6B62] font-display font-semibold text-sm flex items-center justify-center shrink-0">
            {initials || 'AG'}
          </div>
          <div className="min-w-0">
            <p className="font-display text-[13.5px] font-semibold text-[#1A2623] leading-tight truncate">
              {member.name}
            </p>
            <p className="text-[10.5px] text-[#52645F] mt-0.5 truncate">{member.group}</p>
            <p className="font-mono text-[10.5px] font-medium text-[#2E6B62] mt-0.5 tabular-nums">
              {member.memberCode}
            </p>
          </div>
        </div>
        <div className="shrink-0 p-1 rounded-lg border border-[#E6ECE9] bg-white">
          <QrCodeImage value={member.memberCode} size={44} />
        </div>
      </div>

      {/* Bottom scannable barcode strip */}
      <div className="px-4 pb-2 pt-0.5 flex flex-col items-center border-t border-[#EDF1EF] bg-[#FAFCFB]">
        <BarcodeSvg
          value={member.memberCode}
          height={26}
          width={1.35}
          fontSize={9}
          displayValue={false}
          lineColor="#142220"
          background="#FAFCFB"
        />
        <div className="w-full flex items-center justify-between text-[8.5px] text-[#6A7B76] mt-0.5">
          <span className="truncate max-w-[65%]">{settings.address}</span>
          <span className="font-mono text-[#2E6B62] whitespace-nowrap">ID: {member.memberCode}</span>
        </div>
      </div>
    </div>
  );
}
