import { useEffect, useState } from 'react';

interface DropCountdownProps {
  launchAt: string;
}

function getRemaining(targetIso: string) {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return { diff, days, hours, mins, secs };
}

export default function DropCountdown({ launchAt }: DropCountdownProps) {
  const [rem, setRem] = useState(() => getRemaining(launchAt));

  useEffect(() => {
    const id = setInterval(() => setRem(getRemaining(launchAt)), 1000);
    return () => clearInterval(id);
  }, [launchAt]);

  if (rem.diff === 0) {
    return (
      <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase text-emerald-700">
        Dropped Live Now
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2 font-mono text-xs">
      {[
        { v: rem.days, l: 'D' },
        { v: rem.hours, l: 'H' },
        { v: rem.mins, l: 'M' },
        { v: rem.secs, l: 'S' },
      ].map((u) => (
        <span
          key={u.l}
          className="rounded-md bg-[var(--color-ink-strong)] px-2.5 py-1.5 font-bold text-white"
        >
          {String(u.v).padStart(2, '0')}
          <span className="ml-0.5 text-[10px] text-neutral-400">{u.l}</span>
        </span>
      ))}
    </div>
  );
}
