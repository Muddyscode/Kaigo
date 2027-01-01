/** The switch in every house here: from NEPA to your own light. This one goes to Kaigo. */
export function Changeover({ on, flip, className = "" }: { on: boolean; flip: () => void; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Change over from NEPA to Kaigo"
      onClick={flip}
      className={`group rounded-2xl transition active:scale-[0.97] ${className}`}
    >
      <svg viewBox="0 0 208 104" className="h-auto w-full" aria-hidden="true">
        <rect x="2" y="2" width="204" height="100" rx="14" fill="#1a2c55" stroke="#3c5591" strokeWidth="2" />
        {[[13, 13], [195, 13], [13, 91], [195, 91]].map(([x, y]) => (
          <g key={`${x}${y}`}>
            <circle cx={x} cy={y} r="4" fill="#3c5591" />
            <path d={`M${x - 2.5} ${y - 2.5}l5 5`} stroke="#0d1e3f" strokeWidth="1.5" />
          </g>
        ))}
        <circle cx="42" cy="32" r="7" className={`transition-colors duration-300 ${on ? "fill-[#5a2320]" : "animate-live fill-[#ff4b3e]"}`} />
        <circle cx="166" cy="32" r="7" className={`transition-colors duration-300 ${on ? "fill-neon" : "fill-[#1d4a22]"}`} />
        <g fontFamily="var(--font-sans)" fontWeight="700" fontSize="13" textAnchor="middle" letterSpacing="1">
          <text x="42" y="66" className={on ? "fill-[#6f84b5]" : "fill-white"}>NEPA</text>
          <text x="166" y="66" className={on ? "fill-white" : "fill-[#6f84b5]"}>KAIGO</text>
        </g>
        <circle cx="104" cy="70" r="22" fill="#0d1e3f" stroke="#3c5591" strokeWidth="2" />
        <g
          className="transition-transform duration-300 ease-[cubic-bezier(.5,-.4,.4,1.6)] group-hover:[--nudge:8deg]"
          style={{ transformOrigin: "104px 70px", transform: on ? "rotate(42deg)" : "rotate(calc(-42deg + var(--nudge, 0deg)))" }}
        >
          <rect x="98" y="20" width="12" height="56" rx="6" fill="#ff6a00" />
          <circle cx="104" cy="22" r="11" fill="#ff6a00" />
          <circle cx="101" cy="19" r="3.5" fill="#fff" opacity=".45" />
        </g>
        <circle cx="104" cy="70" r="6" fill="#3c5591" />
      </svg>
    </button>
  );
}
