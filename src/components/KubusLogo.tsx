interface KubusLogoProps {
  accentColor: string;
  compact?: boolean;
}

export function KubusLogo({ accentColor, compact = false }: KubusLogoProps) {
  if (compact) {
    return (
      <div className="flex items-center gap-2.5 select-none">
        <svg
          width="24"
          height="24"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="12" height="12" rx="3" fill={accentColor} />
          <rect x="17" y="3" width="12" height="12" rx="3" fill="#f4efe6" fillOpacity="0.9" />
          <rect x="3" y="17" width="12" height="12" rx="3" fill="#f4efe6" fillOpacity="0.55" />
          <rect x="17" y="17" width="12" height="12" rx="3" fill={accentColor} fillOpacity="0.65" />
        </svg>
        <span className="font-display text-lg font-bold tracking-tight text-[#f4efe6] whitespace-nowrap">
          KUBUS
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start select-none">
      <svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        fill="none"
        className="mb-4"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="16" height="16" rx="4" fill={accentColor} />
        <rect x="20" y="2" width="16" height="16" rx="4" fill="#f4efe6" fillOpacity="0.92" />
        <rect x="20" y="20" width="16" height="16" rx="4" fill={accentColor} fillOpacity="0.72" />
        <rect x="38" y="20" width="16" height="16" rx="4" fill="#f4efe6" fillOpacity="0.6" />
        <rect x="2" y="38" width="16" height="16" rx="4" fill="#f4efe6" fillOpacity="0.28" />
        <rect x="20" y="38" width="16" height="16" rx="4" fill="#f4efe6" fillOpacity="0.88" />
        <rect x="6" y="6" width="8" height="8" rx="2" fill="#181a20" fillOpacity="0.22" />
        <rect x="24" y="24" width="8" height="8" rx="2" fill="#181a20" fillOpacity="0.22" />
      </svg>
      <h1 className="font-display text-[clamp(3rem,6.5vw,5rem)] leading-[0.95] font-extrabold tracking-tight text-[#f4efe6]">
        KUBUS
      </h1>
    </div>
  );
}
