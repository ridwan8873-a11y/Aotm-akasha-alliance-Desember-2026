export function FlightHorizonBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle aviation coordinate mesh */}
      <div className="aviation-grid-bg absolute inset-0 opacity-65" />

      {/* Atmospheric aurora depth orbs */}
      <div className="animate-aurora-slow absolute -right-24 -top-24 h-[440px] w-[440px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.16)_0%,transparent_70%)] blur-2xl" />
      <div
        className="animate-aurora-slow absolute -left-24 bottom-0 h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(200,162,74,0.14)_0%,transparent_70%)] blur-2xl"
        style={{ animationDelay: '-7s' }}
      />

      {/* Great-circle SVG aviation flight arcs */}
      <svg
        viewBox="0 0 1440 720"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full opacity-55"
      >
        <defs>
          <linearGradient id="aotm-arc-gold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#DFC072" stopOpacity="0" />
            <stop offset="50%" stopColor="#F0D998" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="aotm-arc-sky" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
            <stop offset="55%" stopColor="#7DD3FC" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#DFC072" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Faint static radar arcs */}
        <path
          d="M -60 540 Q 420 140 1020 330"
          stroke="rgba(223, 192, 114, 0.14)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <path
          d="M 180 680 Q 740 160 1480 280"
          stroke="rgba(125, 211, 252, 0.12)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle
          cx="1020"
          cy="330"
          r="210"
          stroke="rgba(125, 211, 252, 0.06)"
          strokeWidth="1"
        />
        <circle
          cx="1020"
          cy="330"
          r="340"
          stroke="rgba(223, 192, 114, 0.05)"
          strokeWidth="1"
        />

        {/* Luminous traveling route pulses */}
        <path
          d="M -60 540 Q 420 140 1020 330"
          stroke="url(#aotm-arc-gold)"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="animate-flight-arc"
        />
        <path
          d="M 180 680 Q 740 160 1480 280"
          stroke="url(#aotm-arc-sky)"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="animate-flight-arc-delayed"
        />

        {/* Subtle waypoint crosshairs */}
        <g stroke="rgba(240, 217, 152, 0.35)" strokeWidth="1">
          <line x1="1014" y1="330" x2="1026" y2="330" />
          <line x1="1020" y1="324" x2="1020" y2="336" />
        </g>
      </svg>
    </div>
  );
}
