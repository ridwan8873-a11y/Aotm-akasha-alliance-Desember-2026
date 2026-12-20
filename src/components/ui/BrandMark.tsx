import { useState } from 'react';
import { Plane } from 'lucide-react';
import { LOGO_ASSET_PATH } from '../../types/aotm';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-20 w-20',
  xl: 'h-28 w-28',
};

export function BrandMark({ size = 'md', className = '' }: BrandMarkProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center rounded-xl border border-[#C8A24A]/40 bg-[#040B1A] text-[#DFC072] ${className}`}
      >
        <Plane className="h-1/2 w-1/2" />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} shrink-0 overflow-hidden rounded-xl border border-[#C8A24A]/35 bg-[#03050A] ${className}`}
    >
      <img
        src={LOGO_ASSET_PATH}
        alt="Nusantara Alliance AOTM Emblem"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
