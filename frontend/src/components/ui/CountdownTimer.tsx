'use client';

import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface CountdownTimerProps {
  targetIso: string;
  onExpire?: () => void;
  variant?: 'pink' | 'dark';
}

export default function CountdownTimer({
  targetIso,
  onExpire,
  variant = 'pink',
}: CountdownTimerProps) {
  const [remaining, setRemaining] = useState<{ h: string; m: string; s: string; expired: boolean }>({
    h: '00',
    m: '00',
    s: '00',
    expired: false,
  });

  useEffect(() => {
    const compute = () => {
      const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
      if (diff <= 0) {
        setRemaining({ h: '00', m: '00', s: '00', expired: true });
        onExpire?.();
        return true;
      }
      const totalSec = Math.floor(diff / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      setRemaining({
        h: String(h).padStart(2, '0'),
        m: String(m).padStart(2, '0'),
        s: String(s).padStart(2, '0'),
        expired: false,
      });
      return false;
    };

    const done = compute();
    if (done) return;

    const timer = setInterval(() => {
      if (compute()) clearInterval(timer);
    }, 1000);

    return () => clearInterval(timer);
  }, [targetIso, onExpire]);

  const boxStyle =
    variant === 'pink'
      ? 'bg-[#C96F91] text-white'
      : 'bg-[#4A3940] text-white';

  return (
    <div className="inline-flex items-center gap-1.5">
      <Clock className="w-4 h-4 text-[#C96F91]" />
      <span className={`px-2 py-1 rounded-lg text-xs font-semibold tabular-nums ${boxStyle}`}>
        {remaining.h}
      </span>
      <span className="text-[#C96F91] font-bold">:</span>
      <span className={`px-2 py-1 rounded-lg text-xs font-semibold tabular-nums ${boxStyle}`}>
        {remaining.m}
      </span>
      <span className="text-[#C96F91] font-bold">:</span>
      <span className={`px-2 py-1 rounded-lg text-xs font-semibold tabular-nums ${boxStyle}`}>
        {remaining.s}
      </span>
    </div>
  );
}
