interface LogoProps {
  size?: number;
  withWordmark?: boolean;
  subtitle?: string;
}

export function Logo({ size = 36, withWordmark = true, subtitle = 'Stealth Projects' }: LogoProps) {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/favicon.svg"
        width={size}
        height={size}
        alt="Stealth Projects"
        className="shrink-0 drop-shadow-[0_0_12px_rgba(34,255,136,0.35)]"
      />
      {withWordmark ? (
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold tracking-tight text-white">
            Stealth <span className="text-[#22ff88]">Keyauth</span>
          </p>
          <p className="truncate text-[11px] uppercase tracking-[0.18em] text-zinc-500">{subtitle}</p>
        </div>
      ) : null}
    </div>
  );
}
