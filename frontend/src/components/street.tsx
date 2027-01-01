import type { CSSProperties, ReactNode } from "react";
import type { OrderStatus } from "../api/client";
import { MARK } from "./brand";

/* Kaigo's own picture: a street at night that comes on. Every scene is drawn here from the same few
   parts. `data-on` on the svg lights it, and the stylesheet does the rest. */

const later = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** A window. `d` is how long after the switch it comes on, so a street never lights all at once. */
function Win({ x, y, w = 20, h = 24, d = 0, kind = "plain" }: { x: number; y: number; w?: number; h?: number; d?: number; kind?: "plain" | "fan" | "tv" | "curtain" }) {
  return (
    <g style={later(d)}>
      <rect className={kind === "tv" ? "win tv" : "win"} x={x} y={y} width={w} height={h} rx="1.5" />
      {kind === "fan" && (
        <g className="shade">
          <circle cx={x + w / 2} cy={y + h * 0.42} r={w * 0.24} fill="none" strokeWidth="1.6" />
          <path d={`M${x + w / 2} ${y + h * 0.66}V${y + h}`} strokeWidth="1.8" />
        </g>
      )}
      {kind === "curtain" && <path className="shade-fill" d={`M${x} ${y}h${w}c-2 ${h * 0.4} -${w * 0.3} ${h * 0.5} -${w * 0.34} ${h}h-${w * 0.32}c0 -${h * 0.5} -${w * 0.3} -${h * 0.6} -${w * 0.34} -${h}z`} opacity=".35" />}
      <path className="frame" d={`M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.5}h${w}`} />
    </g>
  );
}

/** The black water tank on its stand that every compound has. */
function WaterTank({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x + 4} ${y + 26}v20M${x + 24} ${y + 26}v20M${x + 4} ${y + 36}l20 10M${x + 24} ${y + 36}l-20 10`} stroke="#2b3d63" strokeWidth="2" />
      <path d={`M${x} ${y + 6}c0 -4 9 -6 14 -6s14 2 14 6v20h-28z`} fill="#060c1a" stroke="#22345a" />
      <path d={`M${x} ${y + 12}h28M${x} ${y + 19}h28`} stroke="#22345a" />
    </g>
  );
}

/** A small generator: shakes and puffs while the street is on. */
function Gen({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <g className="puffs" fill="#aab6d3">
        <circle cx={x + 39} cy={y - 4} r="3" />
        <circle cx={x + 42} cy={y - 8} r="4" style={later(600)} />
        <circle cx={x + 40} cy={y - 6} r="3.5" style={later(1200)} />
      </g>
      <g className="gen">
        <rect x={x} y={y} width="36" height="22" rx="3" fill="#ff6a00" />
        <path d={`M${x - 2} ${y + 23}h40M${x + 34} ${y + 4}h6v-6`} stroke="#060c1a" strokeWidth="3" fill="none" />
        <rect x={x + 5} y={y + 6} width="13" height="10" rx="1.5" fill="#0d1e3f" />
        <circle className="lamp" cx={x + 26} cy={y + 11} r="3" />
      </g>
    </g>
  );
}

function Pole({ x, top = 150, ground = 430 }: { x: number; top?: number; ground?: number }) {
  return (
    <g stroke="#1e2f55" strokeWidth="5" fill="none">
      <path d={`M${x} ${top}V${ground}`} />
      <path d={`M${x - 24} ${top + 14}h48M${x - 18} ${top + 30}h36`} strokeWidth="3.5" />
    </g>
  );
}

/** Where NEPA's light comes from, when it comes. */
function Transformer({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x - 16} ${y + 36}h74M${x - 8} ${y + 36}v88M${x + 50} ${y + 36}v88`} stroke="#1e2f55" strokeWidth="5" />
      <rect x={x} y={y} width="42" height="35" rx="2" fill="#33466f" />
      <path d={`M${x + 7} ${y + 5}v25M${x + 14} ${y + 5}v25M${x + 21} ${y + 5}v25M${x + 28} ${y + 5}v25M${x + 35} ${y + 5}v25`} stroke="#24365c" strokeWidth="2.5" />
      <path d={`M${x + 8} ${y}v-8M${x + 21} ${y}v-8M${x + 34} ${y}v-8`} stroke="#4c6292" strokeWidth="4" />
    </g>
  );
}

/** The Kaigo tanker from the side, 150 by 66. */
export function Tanker({ moving = false }: { moving?: boolean }) {
  return (
    <g className={moving ? "tanker moving" : "tanker"}>
      <path className="beam" d="M146 42L240 30V66L146 50z" fill="url(#beam)" />
      <path d="M2 50h136v5H2z" fill="#050a17" />
      <rect x="0" y="8" width="98" height="40" rx="19" fill="#0047ab" />
      <path d="M19 8h60a19 19 0 0116 9H3a19 19 0 0116-9z" fill="#fff" opacity=".16" />
      <path d="M4 40h90" stroke="#39ff14" strokeWidth="3" />
      <path transform="translate(16 17) scale(.042)" fill="#f4f4f6" d={MARK} />
      <text x="38" y="34" fill="#f4f4f6" fontSize="17" fontWeight="800" fontFamily="var(--font-display)" textLength="48" lengthAdjust="spacingAndGlyphs">Kaigo</text>
      <path d="M102 12h22c5 0 8 3 10 8l7 15c4 1 6 4 6 8v8h-45z" fill="#ff6a00" />
      <path d="M112 17h12c3 0 5 2 6 5l5 12h-23z" fill="#0d1e3f" />
      <rect className="lamp" x="142" y="41" width="5" height="6" rx="2" />
      {[20, 42, 122].map((x) => (
        <g key={x} className="wheel" style={{ transformOrigin: `${x}px 55px` }}>
          <circle cx={x} cy="55" r="10" fill="#050a17" />
          <circle cx={x} cy="55" r="4.5" fill="#8f9dbd" />
          <path d={`M${x - 4} 55h8M${x} 51v8`} stroke="#050a17" strokeWidth="1.5" />
        </g>
      ))}
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <linearGradient id="beam">
        <stop offset="0" stopColor="#ffe3a1" stopOpacity=".75" />
        <stop offset="1" stopColor="#ffe3a1" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="pool">
        <stop offset="0" stopColor="#ffc85a" stopOpacity=".5" />
        <stop offset="1" stopColor="#ffc85a" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

const Wall = ({ children, x, y, size = 16 }: { children: ReactNode; x: number; y: number; size?: number }) => (
  <text x={x} y={y} fontSize={size} fontWeight="700" letterSpacing=".6" fontFamily="var(--font-sans)" className="paint">
    {children}
  </text>
);

/** The street on the home page. The middle 640 units are all that a phone shows. */
export function Street({ on }: { on: boolean }) {
  const kinds = ["plain", "curtain", "fan", "plain", "tv", "curtain", "plain"] as const;
  return (
    <svg viewBox="0 0 1600 470" preserveAspectRatio="xMidYMax slice" className="scene size-full" data-on={on} aria-hidden="true">
      <Defs />
      <g fill="#dfe8ff" className="stars">
        {[[700, 64], [780, 20], [860, 92], [1180, 36], [1330, 70], [1420, 120], [1500, 28], [1570, 96]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.6" />
        ))}
      </g>
      {/* Far houses, without light whoever is supplying. */}
      <path d="M0 330h70v-34h60v20h50v-60h70v50h90v-30h60v44h80v-70h50v26h70v-40h60v64h110v-44h70v20h60v-56h90v70h80v-34h60v20h70v-50h80v60h90v-36h60v26h50v-40h80v60h90v120H0z" fill="#0a1530" />

      <ellipse className="glow" cx="800" cy="425" rx="760" ry="130" fill="url(#pool)" />

      {/* Wires sag from pole to pole, with a bird's nest of illegal ones in between. */}
      <g fill="none" stroke="#1e2f55" strokeWidth="1.8">
        <path d="M-40 168Q110 214 268 164Q480 226 716 164Q950 226 1194 164Q1400 220 1640 166" />
        <path d="M-40 184Q110 236 268 180Q480 244 716 180Q950 244 1194 180Q1400 238 1640 184" />
        <path d="M716 178Q640 230 600 262M716 178Q770 260 826 300M1194 178Q1130 220 1080 214" strokeWidth="1.2" />
      </g>

      {/* A block of flats */}
      <g>
        <rect x="36" y="196" width="196" height="234" fill="#16264a" />
        <path d="M28 196h212v-10H28z" fill="#22355f" />
        <WaterTank x={52} y={140} />
        {[0, 1, 2].map((floor) => (
          <g key={floor}>
            {[0, 1, 2, 3].map((n) => (
              <Win key={n} x={52 + n * 46} y={214 + floor * 70} w={26} h={30} d={floor * 130 + n * 210 + 200} kind={kinds[(floor * 3 + n) % 7]} />
            ))}
            <path d={`M36 ${258 + floor * 70}h196M36 ${250 + floor * 70}h196`} stroke="#2b4274" strokeWidth="2.5" />
          </g>
        ))}
      </g>

      {/* A bungalow with a zinc roof */}
      <g>
        <path d="M284 352l24-46h150l24 46z" fill="#41321f" />
        <path d="M300 352l20-46M330 352l12-46M362 352l6-46M396 352v-46M428 352l-8-46M458 352l-16-46" stroke="#2d2215" strokeWidth="2.5" />
        <rect x="296" y="352" width="174" height="78" fill="#1a2c55" />
        <Win x={312} y={368} w={30} h={28} d={420} kind="curtain" />
        <Win x={420} y={366} w={30} h={28} d={760} kind="tv" />
        <rect x="366" y="370" width="32" height="60" fill="#0b1731" />
      </g>

      {/* The duplex with the fence, and the notice half of Lagos has painted on it */}
      <g>
        <rect x="524" y="226" width="168" height="204" fill="#1b2f5c" />
        <path d="M512 226l84-44 108 44z" fill="#4a2b22" />
        <Win x={542} y={244} w={34} h={40} d={80} kind="curtain" />
        <Win x={592} y={244} w={34} h={40} d={240} kind="fan" />
        <Win x={642} y={244} w={34} h={40} d={520} />
        <Win x={542} y={318} w={34} h={40} d={0} kind="tv" />
        <Win x={592} y={318} w={34} h={40} d={340} />
        <Win x={642} y={318} w={34} h={40} d={160} kind="curtain" />
        <path d="M524 302h168" stroke="#31497f" strokeWidth="4" />
        <rect x="496" y="368" width="146" height="62" fill="#2a3f70" />
        <path d="M496 368h146" stroke="#3c5591" strokeWidth="4" />
        <Wall x={505} y={394}>THIS HOUSE IS</Wall>
        <Wall x={505} y={414}>NOT FOR SALE</Wall>
        <g stroke="#0047ab" strokeWidth="3" fill="#0b2a66">
          <rect x="644" y="370" width="48" height="60" />
          <path d="M668 370v60M644 390h48M644 410h48" strokeWidth="1.6" />
        </g>
        <Gen x={434} y={407} />
      </g>

      <Pole x={268} />
      <Pole x={716} />
      <Transformer x={728} y={306} />

      {/* The shop at the corner */}
      <g>
        <rect x="806" y="330" width="130" height="100" fill="#24365f" />
        <path d="M798 352l10-26h126l10 26z" fill="#ff6a00" />
        <path d="M822 326l-6 26h18l3-26zM854 326l-2 26h18v-26zM886 326l3 26h18l-5-26z" fill="#f4f4f6" />
        <rect className="sign" x="814" y="300" width="114" height="22" rx="3" />
        <text x="871" y="315" textAnchor="middle" fontSize="11.5" fontWeight="700" fontFamily="var(--font-sans)" className="sign-text">MAMA BISI STORES</text>
        <g style={later(640)}>
          <rect className="win" x="818" y="362" width="76" height="40" />
          <path className="frame" d="M818 382h76M837 362v40M856 362v40M875 362v40" />
        </g>
        <rect x="902" y="364" width="24" height="66" fill="#0b1731" />
      </g>

      {/* Taller flats */}
      <g>
        <rect x="976" y="134" width="176" height="296" fill="#14244a" />
        <path d="M968 134h192v-10H968z" fill="#22355f" />
        <WaterTank x={1100} y={78} />
        {[0, 1, 2, 3].map((floor) => (
          <g key={floor}>
            {[0, 1, 2].map((n) => (
              <Win key={n} x={994 + n * 52} y={152 + floor * 68} w={34} h={34} d={floor * 170 + n * 260 + 120} kind={kinds[(floor * 2 + n * 3) % 7]} />
            ))}
            <path d={`M976 ${200 + floor * 68}h176M976 ${192 + floor * 68}h176`} stroke="#2b4274" strokeWidth="2.5" />
          </g>
        ))}
      </g>
      <Pole x={1194} />

      <g>
        <path d="M1222 356l20-38h140l20 38z" fill="#33405e" />
        <rect x="1232" y="356" width="160" height="74" fill="#1a2c55" />
        <Win x={1248} y={372} w={28} h={26} d={900} />
        <Win x={1346} y={372} w={28} h={26} d={560} kind="fan" />
        <rect x="1296" y="372" width="30" height="58" fill="#0b1731" />
      </g>

      {/* The one that is always still building */}
      <g>
        <path d="M1430 300h140v130h-140z" fill="#1a2746" />
        <path d="M1422 300h156v-8h-156z" fill="#2c3d66" />
        <path d="M1440 292v-62M1484 292v-62M1528 292v-62M1562 292v-62" stroke="#2c3d66" strokeWidth="9" />
        <path d="M1437 230v-20M1443 230v-26M1481 230v-22M1487 230v-16M1525 230v-26M1531 230v-18M1559 230v-20M1565 230v-24" stroke="#5a4634" strokeWidth="1.8" />
        <Win x={1448} y={328} w={30} h={36} d={980} />
        <path d="M1506 328h34v36h-34z" fill="#0b1731" />
      </g>

      <path d="M0 430h1600v40H0z" fill="#0b1224" />
      <path d="M0 430h1600" stroke="#26365c" strokeWidth="3" />
      <path d="M10 452h1600" stroke="#33466f" strokeWidth="2.5" strokeDasharray="34 40" />
      <g className="drive-in">
        <g transform="translate(716 396)">
          <Tanker moving={on} />
        </g>
      </g>
    </svg>
  );
}

const STOPS: Record<OrderStatus, number> = {
  PENDING: 30,
  PAID: 30,
  ACCEPTED: 64,
  IN_PROGRESS: 176,
  DELIVERED: 232,
  UNDELIVERED: 30,
  CANCELLED: 30,
};

/** One order, from the filling station to the gate. The light follows it home. */
export function Trip({ status, className = "" }: { status: OrderStatus; className?: string }) {
  const passed = status === "DELIVERED" ? 4 : status === "IN_PROGRESS" ? 3 : status === "ACCEPTED" ? 1 : 0;
  const home = status === "DELIVERED";
  const open = status !== "PENDING" && status !== "CANCELLED" && status !== "UNDELIVERED";
  return (
    <svg viewBox="0 0 520 250" className={`scene ${className}`} data-on={home} aria-hidden="true">
      <Defs />
      <g fill="#dfe8ff" className="stars">
        {[[150, 30], [214, 62], [268, 22], [330, 52], [500, 24]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1.3" />
        ))}
      </g>
      <path d="M0 160h50v-22h40v12h40v-34h40v26h60v-20h40v30h50v-44h34v20h60v-30h50v40h56v82H0z" fill="#0a1530" />

      {/* Kaigo's own filling station */}
      <g className="depot" data-on={open}>
        <path d="M0 84h132v20H0z" fill="#0047ab" />
        <path d="M0 101h132v4H0z" fill="#39ff14" />
        <text x="14" y="98" fontSize="12" fontWeight="800" fill="#f4f4f6" fontFamily="var(--font-display)">Kaigo</text>
        <path d="M30 104v106M116 104v106" stroke="#2b3d63" strokeWidth="6" />
        <path className="canopy" d="M26 106h86l22 104H4z" />
        <rect x="3" y="164" width="22" height="46" rx="2" fill="#f4f4f6" />
        <rect x="7" y="170" width="14" height="11" fill="#0d1e3f" />
      </g>

      {[176, 236, 296].map((x, n) => (
        <g key={x} className="streetlight" data-on={n < passed} style={later(n * 380)}>
          <path d={`M${x} 210v-94q0 -12 14 -12h6`} stroke="#2b3d63" strokeWidth="4" fill="none" />
          <path className="cone" d={`M${x + 14} 108h14l26 102h-66z`} />
          <path className="lamp" d={`M${x + 12} 102h18v6h-18z`} />
        </g>
      ))}

      {/* Your house */}
      <ellipse className="glow" cx="440" cy="206" rx="130" ry="70" fill="url(#pool)" />
      <rect x="378" y="92" width="124" height="118" fill="#1b2f5c" />
      <path d="M368 92l62-34 82 34z" fill="#4a2b22" />
      <Win x={392} y={106} w={26} h={30} d={0} kind="curtain" />
      <Win x={428} y={106} w={26} h={30} d={220} kind="fan" />
      <Win x={464} y={106} w={26} h={30} d={430} />
      <Win x={428} y={160} w={26} h={30} d={120} kind="tv" />
      <Win x={464} y={160} w={26} h={30} d={330} kind="curtain" />
      <path d="M378 148h124" stroke="#31497f" strokeWidth="3" />
      <rect x="396" y="174" width="124" height="36" fill="#2a3f70" />
      <path d="M396 174h124" stroke="#3c5591" strokeWidth="3" />
      <g className="gate" data-open={home}>
        <rect x="356" y="170" width="40" height="40" fill="#0b2a66" stroke="#0047ab" strokeWidth="2.5" />
        <path d="M376 170v40M356 190h40" stroke="#0047ab" strokeWidth="1.5" />
      </g>
      <Gen x={466} y={188} />

      <path d="M0 210h520v40H0z" fill="#0b1224" />
      <path d="M0 210h520" stroke="#26365c" strokeWidth="2.5" />
      <path d="M6 231h520" stroke="#33466f" strokeWidth="2" strokeDasharray="22 26" />
      <g className="truck-spot" style={{ transform: `translateX(${STOPS[status]}px)` }}>
        <g transform="translate(0 178) scale(.78)">
          <Tanker moving={status === "IN_PROGRESS"} />
        </g>
      </g>
    </svg>
  );
}

const PER_FLOOR = 6;
const FLOORS = 4;
export const WINDOWS = PER_FLOOR * FLOORS;

/** A block of flats as a meter: one lit window for each hour of light, or day of cooking. */
export function Flats({ lit, className = "" }: { lit: number; className?: string }) {
  const kinds = ["plain", "curtain", "fan", "plain", "tv", "plain", "curtain", "plain", "plain", "fan", "curtain"] as const;
  return (
    <svg viewBox="0 0 280 214" className={`scene ${className}`} aria-hidden="true">
      <Defs />
      <ellipse cx="140" cy="206" rx="140" ry="46" fill="url(#pool)" opacity={Math.min(1, lit / WINDOWS)} className="transition-opacity duration-700" />
      <WaterTank x={196} y={-2} />
      <path d="M22 40h236v9H22z" fill="#2b4274" />
      <rect x="30" y="49" width="220" height="157" fill="#1b2f5c" />
      {Array.from({ length: WINDOWS }, (_, n) => {
        const floor = Math.floor(n / PER_FLOOR);
        return (
          <g key={n} data-on={n < lit}>
            <Win x={42 + (n % PER_FLOOR) * 34} y={170 - floor * 38} w={24} h={25} d={(n % PER_FLOOR) * 45} kind={kinds[n % kinds.length]} />
          </g>
        );
      })}
      {[1, 2, 3].map((floor) => (
        <path key={floor} d={`M30 ${200 - floor * 38}h220`} stroke="#2b4274" strokeWidth="3" />
      ))}
      <path d="M0 206h280" stroke="#33466f" strokeWidth="3" />
    </svg>
  );
}

/** The delivery truck, small enough for a list. White and orange, since yellow only ever means light. */
export function MiniTruck(size: { className?: string; x?: number; y?: number; width?: number; height?: number }) {
  return (
    <svg viewBox="0 0 40 22" aria-hidden="true" {...size}>
      <rect x="1" y="3" width="24" height="13" rx="4" fill="#f4f4f6" />
      <path d="M26 5h7l6 6v5H26z" fill="#ff6b00" />
      <path d="M30 7.5h2.5l3 3.5H30z" fill="#0d1e3f" />
      <g fill="#0b1224" stroke="#f4f4f6" strokeWidth="1.6">
        <circle cx="8" cy="18" r="3" />
        <circle cx="17" cy="18" r="3" />
        <circle cx="32" cy="18" r="3" />
      </g>
    </svg>
  );
}

/** One small building for one order: dark while it waits, with the truck outside while fuel is on
 *  the way, lit after. An order always gets the same one, so the admin's street keeps its shape. */
export function House({ id, state, className = "" }: { id: number; state: "dark" | "coming" | "lit"; className?: string }) {
  return (
    <svg viewBox="0 0 64 82" preserveAspectRatio="xMidYMax meet" className={`scene ${className}`} data-on={state === "lit"} aria-hidden="true">
      {id % 3 === 0 && (
        <>
          <path d="M3 50L32 30l29 20z" fill="#5a3327" />
          <rect x="8" y="50" width="48" height="32" fill="#24396b" />
          <Win x={13} y={56} w={12} h={13} />
          <Win x={39} y={56} w={12} h={13} d={160} />
          <rect x="27" y="60" width="9" height="22" fill="#0b1731" />
        </>
      )}
      {id % 3 === 1 && (
        <>
          <path d="M5 22L32 6l27 16z" fill="#6a3a2a" />
          <rect x="10" y="22" width="44" height="60" fill="#1f3466" />
          <Win x={15} y={28} w={14} h={15} />
          <Win x={35} y={28} w={14} h={15} d={200} />
          <path d="M10 50h44" stroke="#3c5591" strokeWidth="2" />
          <Win x={15} y={57} w={14} h={15} d={320} />
          <rect x="36" y="58" width="11" height="24" fill="#0b1731" />
        </>
      )}
      {id % 3 === 2 && (
        <>
          <path d="M44 8h11v9H44z" fill="#060c1a" stroke="#3c5591" />
          <path d="M6 17h52v4H6z" fill="#3c5591" />
          <rect x="9" y="21" width="46" height="61" fill="#1b2f5c" />
          {[0, 1, 2].map((floor) => (
            <g key={floor}>
              <Win x={14} y={26 + floor * 19} w={10} h={12} d={floor * 120} />
              <Win x={27} y={26 + floor * 19} w={10} h={12} d={floor * 120 + 180} />
              <Win x={40} y={26 + floor * 19} w={10} h={12} d={floor * 120 + 60} />
            </g>
          ))}
        </>
      )}
      {state === "coming" && <MiniTruck x={6} y={54} width={51} height={28} />}
    </svg>
  );
}
