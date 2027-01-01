import { useId } from "react";
import type { FuelType } from "../api/client";
import canGreen from "../assets/can-green.webp";
import canOrange from "../assets/can-orange.webp";

export const MARK =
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

/** Drawn on the same 228 by 292 sheet, so the shapes can stand side by side. */
const CAN_BODY =
  "M34 62 C36 54 44 50 52 50 L78 50 C104 48 118 22 150 22 C178 22 186 44 192 62 L206 104 L206 262 C206 274 198 282 186 282 L42 282 C30 282 22 274 22 262 L22 104 Z M118 82 C108 88 108 100 120 104 C140 108 166 106 170 92 C172 70 162 54 150 54 C138 54 130 74 118 82 Z";
const CYLINDER_BODY =
  "M26 128 C26 92 62 78 114 78 C166 78 202 92 202 128 V236 C202 262 170 272 114 272 C58 272 26 262 26 236 Z";
const CYLINDER_COLLAR =
  "M68 88 V40 C68 30 76 24 86 24 H142 C152 24 160 30 160 40 V88 Z M84 44 V66 H144 V44 C144 41 142 40 139 40 H89 C86 40 84 41 84 44 Z";

const SHAPE: Record<FuelType, { body: string; fill: string; label: number }> = {
  PETROL_PMS: { body: CAN_BODY, fill: "var(--color-solar)", label: 140 },
  DIESEL_AGO: { body: CAN_BODY, fill: "var(--color-neon)", label: 140 },
  GAS_LPG: { body: CYLINDER_BODY, fill: "#2f78ea", label: 130 },
};
const TOP = 18;
const BOTTOM = 282;

function CylinderTop() {
  return (
    <>
      <rect x="102" y="46" width="24" height="34" rx="5" fill="var(--color-neon)" />
      <path d={CYLINDER_COLLAR} fillRule="evenodd" fill="var(--color-navy)" stroke="#2c4676" strokeWidth="2" />
      <path d="M52 262 H176 V280 C176 284 173 286 169 286 H59 C55 286 52 284 52 280 Z" fill="var(--color-navy)" stroke="#2c4676" strokeWidth="2" />
    </>
  );
}

/** A jerrycan or a gas cylinder that fills. `level` runs from 0 to 1. */
export function Gauge({ fuel, level = 1, className }: { fuel: FuelType; level?: number; className?: string }) {
  const clip = useId();
  const { body, fill, label } = SHAPE[fuel];
  const surface = BOTTOM - (BOTTOM - TOP) * Math.min(1, Math.max(0, level));
  return (
    <svg viewBox="0 0 228 292" className={className} aria-hidden="true">
      <clipPath id={clip}>
        <path d={body} clipRule="evenodd" />
      </clipPath>
      {fuel === "GAS_LPG" && <CylinderTop />}
      <path d={body} fillRule="evenodd" fill={fill} opacity="0.22" />
      <g clipPath={`url(#${clip})`}>
        <g
          style={{ transform: `translateY(${surface}px)` }}
          className="transition-transform duration-700 ease-out"
        >
          <path
            className="animate-slosh"
            fill={fill}
            d="M-10 0 Q5 -7 20 0 T50 0 T80 0 T110 0 T140 0 T170 0 T200 0 T230 0 T260 0 T290 0 V300 H-10 Z"
          />
        </g>
      </g>
      {fuel !== "GAS_LPG" && <rect x="40" y="26" width="42" height="22" rx="5" fill="var(--color-navy)" />}
      <rect x="54" y={label} width="120" height="104" rx="9" fill="var(--color-navy)" />
      <path transform={`translate(88 ${label + 18}) scale(.142)`} fill="var(--color-crystal)" d={MARK} />
    </svg>
  );
}

/** What the customer gets, as the brand kit shows it. The kit has no gas cylinder, so that one is
 *  drawn here to match its jerrycans. */
export function FuelPicture({ fuel, className = "" }: { fuel: FuelType; className?: string }) {
  const id = useId();
  if (fuel !== "GAS_LPG") {
    return <img src={fuel === "PETROL_PMS" ? canOrange : canGreen} alt="" width={560} height={784} className={className} />;
  }
  return (
    <svg viewBox="14 14 200 280" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}steel`}>
          <stop offset="0" stopColor="#002a6e" />
          <stop offset="0.16" stopColor="#0a4db4" />
          <stop offset="0.34" stopColor="#3b86f2" />
          <stop offset="0.5" stopColor="#1763cf" />
          <stop offset="0.8" stopColor="#0047ab" />
          <stop offset="1" stopColor="#00235c" />
        </linearGradient>
        <linearGradient id={`${id}dome`} x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.86" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={`${id}label`} x2="0" y2="1">
          <stop offset="0" stopColor="#2f4166" />
          <stop offset="1" stopColor="#14233f" />
        </linearGradient>
      </defs>
      <CylinderTop />
      <path d={CYLINDER_BODY} fill={`url(#${id}steel)`} />
      <path d={CYLINDER_BODY} fill={`url(#${id}dome)`} />
      <path d="M26 122 H202 M26 246 H202" stroke="#000" strokeOpacity="0.18" strokeWidth="2" />
      <rect x="46" y="132" width="136" height="104" rx="4" fill={`url(#${id}label)`} />
      <path transform="translate(60 148) scale(.09)" fill="#2169cc" d={MARK} />
      <g fill="var(--color-crystal)" fontFamily="var(--font-display)">
        <text x="102" y="190" fontSize="16" fontWeight="800" textLength="68" lengthAdjust="spacingAndGlyphs">Kaigo</text>
        <text x="103" y="204" fontSize="8" fontWeight="700" textLength="66">ENERGY</text>
      </g>
    </svg>
  );
}
