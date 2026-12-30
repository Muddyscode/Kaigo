import { useId } from "react";
import type { FuelType } from "../api/client";

const MARK =
  "M0 0H116V146L253 0H385L234 176L385 325L234 482H96L234 331L147 247C116 241 124 285 193 331L146 375H0Z";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 385 482" className={className} fill="currentColor" aria-hidden="true">
      <path d={MARK} />
    </svg>
  );
}

export function Logo({ className = "text-cobalt" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark className="h-9 w-auto" />
      <span className="leading-none">
        <span className="block font-display text-xl font-extrabold tracking-tight">Kaigo</span>
        <span className="mt-0.5 block text-[0.6rem] font-medium tracking-[0.34em]">ENERGY</span>
      </span>
    </span>
  );
}

const CAN = { PETROL_PMS: "var(--color-solar)", DIESEL_AGO: "var(--color-neon)" };
const BODY =
  "M34 62 C36 54 44 50 52 50 L78 50 C104 48 118 22 150 22 C178 22 186 44 192 62 L206 104 L206 262 C206 274 198 282 186 282 L42 282 C30 282 22 274 22 262 L22 104 Z M118 82 C108 88 108 100 120 104 C140 108 166 106 170 92 C172 70 162 54 150 54 C138 54 130 74 118 82 Z";
const TOP = 110;
const BOTTOM = 282;

/** The brand kit's jerrycan. Orange holds petrol, green holds diesel, and `level` (0 to 1) is
 *  how full it is. */
export function JerryCan({
  fuel,
  level = 1,
  className,
}: {
  fuel: FuelType;
  level?: number;
  className?: string;
}) {
  const clip = useId();
  const surface = BOTTOM - (BOTTOM - TOP) * Math.min(1, Math.max(0, level));
  return (
    <svg viewBox="0 0 228 292" className={className} aria-hidden="true">
      <clipPath id={clip}>
        <path d={BODY} clipRule="evenodd" />
      </clipPath>
      <path d={BODY} fillRule="evenodd" fill={CAN[fuel]} opacity="0.22" />
      <g clipPath={`url(#${clip})`}>
        <g
          style={{ transform: `translateY(${surface}px)` }}
          className="transition-transform duration-700 ease-out"
        >
          <path
            className="animate-slosh"
            fill={CAN[fuel]}
            d="M-10 0 Q5 -7 20 0 T50 0 T80 0 T110 0 T140 0 T170 0 T200 0 T230 0 T260 0 T290 0 V300 H-10 Z"
          />
        </g>
      </g>
      <rect x="40" y="26" width="42" height="22" rx="5" fill="var(--color-navy)" />
      <rect x="54" y="140" width="120" height="104" rx="9" fill="var(--color-navy)" />
      <path transform="translate(88 158) scale(.142)" fill="var(--color-crystal)" d={MARK} />
    </svg>
  );
}
