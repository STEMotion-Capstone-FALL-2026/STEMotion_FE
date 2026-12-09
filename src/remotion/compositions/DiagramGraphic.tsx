import React from 'react';
import type { CircuitDiagram, DiagramExplainerProps } from '../../types/stem';

const CELL_W = 360;
const CELL_H = 280;
const CELL_GAP = 24;
const CELL_PAD = 12;

function clampBulbs(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(6, Math.round(value)));
}

function MultiCircuitSvg({
  circuits,
  time,
}: {
  circuits: CircuitDiagram[];
  time: number;
}) {
  const cols = circuits.length <= 2 ? circuits.length : 2;
  const rows = Math.ceil(circuits.length / cols);
  const totalW = CELL_PAD * 2 + cols * CELL_W + (cols - 1) * CELL_GAP;
  const totalH = CELL_PAD * 2 + rows * CELL_H + (rows - 1) * CELL_GAP;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="w-full h-full"
      role="img"
      aria-label="Mạch điện kín"
      data-multi-circuit="true"
    >
      <defs>
        {circuits.map((circuit, idx) => (
          <clipPath key={`clip-${circuit.id || idx}`} id={`circuit-clip-${idx}`}>
            <rect x="2" y="2" width={CELL_W - 4} height={CELL_H - 4} rx="14" />
          </clipPath>
        ))}
      </defs>

      {circuits.map((circuit, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ox = CELL_PAD + col * (CELL_W + CELL_GAP);
        const oy = CELL_PAD + row * (CELL_H + CELL_GAP);

        const safeBranches =
          Array.isArray(circuit.branches) && circuit.branches.length > 0
            ? circuit.branches
            : [{ bulbs: 1 }];

        const batteryX = 52;
        const midY = 152;
        const leftBusX = 96;
        const rightBusX = CELL_W - 32;
        const topY = 74;
        const bottomY = safeBranches.length === 1 ? 74 : 216;
        const returnY = 248;

        const branchYs =
          safeBranches.length === 1
            ? [topY]
            : safeBranches.map(
                (_, bIdx) => topY + (bIdx * (bottomY - topY)) / (safeBranches.length - 1)
              );

        const feedWire = `M ${batteryX} ${midY - 7} V ${topY} H ${leftBusX} V ${bottomY}`;
        const returnWire = `M ${rightBusX} ${topY} V ${returnY} H ${batteryX} V ${midY + 7}`;

        return (
          <g
            key={circuit.id || idx}
            data-circuit-id={circuit.id}
            data-circuit-label={circuit.label}
            data-region-x={ox}
            data-region-y={oy}
            data-region-width={CELL_W}
            data-region-height={CELL_H}
            transform={`translate(${ox} ${oy})`}
          >
            {/* Isolated region frame */}
            <rect
              x="2"
              y="2"
              width={CELL_W - 4}
              height={CELL_H - 4}
              rx="14"
              fill="#0f172a"
              fillOpacity="0.55"
              stroke="#334155"
              strokeWidth="2"
            />

            <g clipPath={`url(#circuit-clip-${idx})`}>
              {/* Circuit Label strictly inside its own region */}
              <text
                x={CELL_W / 2}
                y="32"
                fill="#e2e8f0"
                fontSize="16"
                fontWeight="700"
                textAnchor="middle"
                data-circuit-heading={circuit.id}
              >
                {circuit.label || `Sơ đồ ${idx + 1}`}
              </text>

              {/* Main feed & return buses */}
              <path d={feedWire} fill="none" stroke="#64748b" strokeWidth="4" />
              <path
                d={feedWire}
                fill="none"
                stroke="#67e8f9"
                strokeWidth="2.5"
                strokeDasharray="6 18"
                strokeDashoffset={-time * 36}
              />
              <path d={returnWire} fill="none" stroke="#64748b" strokeWidth="4" />
              <path
                d={returnWire}
                fill="none"
                stroke="#67e8f9"
                strokeWidth="2.5"
                strokeDasharray="6 18"
                strokeDashoffset={-time * 36}
              />

              {/* Parallel branches between the same two terminals */}
              {safeBranches.map((branch, bIdx) => {
                const y = branchYs[bIdx];
                const bulbCount = clampBulbs(branch.bulbs);
                const radius = bulbCount >= 4 ? 13 : bulbCount === 3 ? 16 : 19;
                const branchWire = `M ${leftBusX} ${y} H ${rightBusX}`;
                const spanStart = leftBusX + 18;
                const spanEnd = rightBusX - 18;
                const step = (spanEnd - spanStart) / (bulbCount + 1);
                // Ohm's law: fewer series bulbs -> lower branch resistance -> faster electron drift & brighter halo
                const branchSpeed = 52 / bulbCount;
                const brightness = 1 / Math.sqrt(bulbCount);
                const haloOpacity = Number((0.16 + 0.34 * brightness * (0.75 + 0.25 * Math.sin(time * 5))).toFixed(3));
                const wireSpan = rightBusX - leftBusX;
                const e1X = leftBusX + ((time * branchSpeed * 1.4) % wireSpan);
                const e2X = leftBusX + (((time * branchSpeed * 1.4) + wireSpan * 0.5) % wireSpan);

                return (
                  <g
                    key={branch.id || bIdx}
                    data-branch-index={bIdx}
                    data-bulb-count={bulbCount}
                  >
                    <path d={branchWire} fill="none" stroke="#64748b" strokeWidth="4" />
                    <path
                      d={branchWire}
                      fill="none"
                      stroke="#67e8f9"
                      strokeWidth="2.5"
                      strokeDasharray="6 18"
                      strokeDashoffset={-time * branchSpeed}
                    />
                    {/* Flowing electron particles */}
                    <circle cx={e1X} cy={y} r="3" fill="#22d3ee" opacity="0.9" />
                    <circle cx={e2X} cy={y} r="3" fill="#22d3ee" opacity="0.9" />
                    {/* Bus junction dots when multiple parallel branches */}
                    {safeBranches.length > 1 && (
                      <>
                        <circle cx={leftBusX} cy={y} r="4" fill="#38bdf8" />
                        <circle cx={rightBusX} cy={y} r="4" fill="#38bdf8" />
                      </>
                    )}
                    {/* Series bulbs on this branch */}
                    {Array.from({ length: bulbCount }).map((_, k) => {
                      const cx = spanStart + step * (k + 1);
                      const d = Math.round(radius * 0.68);
                      return (
                        <g key={k} data-bulb-index={k}>
                          <circle
                            cx={cx}
                            cy={y}
                            r={radius + 7 * brightness}
                            fill="#fde047"
                            opacity={haloOpacity}
                          />
                          <circle
                            cx={cx}
                            cy={y}
                            r={radius}
                            fill={bulbCount === 1 ? '#a16207' : '#713f12'}
                            stroke="#fbbf24"
                            strokeWidth="3.5"
                          />
                          <path
                            d={`M ${cx - d} ${y - d} L ${cx + d} ${y + d} M ${cx - d} ${y + d} L ${cx + d} ${y - d}`}
                            stroke="#fef08a"
                            strokeWidth="2.5"
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Independent Power Source (Battery) for this circuit */}
              <g data-circuit-source={circuit.id}>
                <path
                  d={`M ${batteryX - 18} ${midY - 7} H ${batteryX + 18} M ${batteryX - 10} ${midY + 7} H ${batteryX + 10}`}
                  stroke="#fbbf24"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <text x={batteryX - 28} y={midY - 3} fill="#fde68a" fontSize="12" fontWeight="700">
                  +
                </text>
                <text x={batteryX - 27} y={midY + 12} fill="#94a3b8" fontSize="12" fontWeight="700">
                  −
                </text>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export function DiagramGraphic({
  type,
  frame,
  fps,
  circuits,
}: {
  type: DiagramExplainerProps['svgType'];
  frame: number;
  fps: number;
  circuits?: CircuitDiagram[];
}) {
  const time = frame / fps;
  if (type === 'circuit') {
    if (Array.isArray(circuits) && circuits.length > 0) {
      return <MultiCircuitSvg circuits={circuits} time={time} />;
    }
    const wire = 'M 90 146 V 65 H 300 V 125 M 300 175 V 235 H 90 V 158';
    const rayPulse = 0.45 + 0.45 * Math.sin(time * 4);
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Mạch điện kín">
        <path d={wire} fill="none" stroke="#64748b" strokeWidth="5" />
        <path d={wire} fill="none" stroke="#67e8f9" strokeWidth="3"
          strokeDasharray="6 22" strokeDashoffset={-time * 32} />
        {/* Battery */}
        <path d="M 64 146 H 116 M 76 158 H 104" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
        <text x="48" y="144" fill="#fde68a" fontSize="13" fontWeight="700">+</text>
        <text x="49" y="166" fill="#94a3b8" fontSize="13" fontWeight="700">−</text>
        {/* Current direction indicator */}
        <path d="M 185 58 L 200 65 L 185 72" fill="none" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <text x="195" y="48" fill="#7dd3fc" fontSize="12" fontWeight="700" textAnchor="middle">I</text>
        {/* Bulb */}
        <circle cx="300" cy="150" r="25" fill="#713f12" stroke="#fbbf24" strokeWidth="4" />
        <path d="m 283 133 34 34 m -34 0 34 -34" stroke="#fde68a" strokeWidth="3" />
        {/* Light rays */}
        <path
          d="M 332 150 H 348 M 323 127 L 335 115 M 323 173 L 335 185 M 268 150 H 252 M 277 127 L 265 115 M 277 173 L 265 185"
          stroke="#fde047"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity={rayPulse}
        />
      </svg>
    );
  }
  if (type === 'atom') {
    const orbits = [
      { rot: -28, speed: 2.2, color: '#38bdf8', phase: 0 },
      { rot: 32, speed: -1.8, color: '#34d399', phase: 2.1 },
      { rot: 88, speed: 2.5, color: '#f472b6', phase: 4.2 },
    ];
    const pulse = 1 + 0.06 * Math.sin(time * 3.5);
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Minh họa nguyên tử">
        <g transform="translate(200 150)">
          <circle r="54" fill="rgba(168, 85, 247, 0.12)" />
          {orbits.map((orb, idx) => {
            const rad = time * orb.speed + orb.phase;
            const ex = 132 * Math.cos(rad);
            const ey = 54 * Math.sin(rad);
            return (
              <g key={idx} transform={`rotate(${orb.rot})`}>
                <ellipse rx="132" ry="54" fill="none" stroke={orb.color} strokeOpacity="0.45" strokeWidth="2.5" />
                <circle cx={ex} cy={ey} r="12" fill={orb.color} opacity="0.22" />
                <circle cx={ex} cy={ey} r="6.5" fill={orb.color} stroke="#ffffff" strokeWidth="1.5" />
              </g>
            );
          })}
          {/* Multi-nucleon Nucleus */}
          <g transform={`scale(${pulse})`}>
            <circle cx="-7" cy="-6" r="10" fill="#f43f5e" />
            <circle cx="8" cy="-5" r="10" fill="#a855f7" />
            <circle cx="-5" cy="8" r="10" fill="#a855f7" />
            <circle cx="7" cy="7" r="10" fill="#fb7185" />
            <circle cx="0" cy="0" r="11" fill="#c084fc" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        </g>
      </svg>
    );
  }
  if (type === 'cell') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Minh họa tế bào">
        {/* Outer membrane + inner plasma rim */}
        <ellipse cx="200" cy="150" rx="154" ry="102" fill="#0f3d39" stroke="#2dd4bf" strokeWidth="6" />
        <ellipse cx="200" cy="150" rx="142" ry="90" fill="#134e4a" stroke="#5eead4" strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
        {/* Endoplasmic Reticulum folds */}
        <path
          d="M 135 128 Q 112 148 134 172 M 122 120 Q 95 150 120 182"
          fill="none"
          stroke="#c084fc"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Nucleus + Nucleolus */}
        <ellipse cx="185" cy="148" rx="44" ry="36" fill="#6b21a8" stroke="#c084fc" strokeWidth="3" />
        <circle cx="179" cy="147" r="13" fill="#e9d5ff" />
        {/* Mitochondria with cristae */}
        <g transform={`translate(${274 + Math.sin(time) * 4} ${116 + Math.cos(time) * 3}) rotate(-22)`}>
          <ellipse rx="24" ry="11" fill="#9a3412" stroke="#fb923c" strokeWidth="2.5" />
          <path d="M -16 0 Q -8 -6 0 0 Q 8 6 16 0" fill="none" stroke="#fed7aa" strokeWidth="2" />
        </g>
        <g transform={`translate(${126 + Math.cos(time * 0.9) * 3} ${204 + Math.sin(time * 0.9) * 3}) rotate(18)`}>
          <ellipse rx="21" ry="10" fill="#9a3412" stroke="#fb923c" strokeWidth="2.5" />
          <path d="M -14 0 Q -7 -5 0 0 Q 7 5 14 0" fill="none" stroke="#fed7aa" strokeWidth="2" />
        </g>
        {/* Golgi stack */}
        <path
          d="M 248 186 Q 268 176 286 188 M 252 196 Q 270 187 284 198"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Drifting Ribosomes / Vesicles */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={200 + Math.cos(i + time * 0.3) * 105}
            cy={150 + Math.sin(i + time * 0.3) * 60}
            r="4.5"
            fill="#99f6e4"
          />
        ))}
      </svg>
    );
  }
  if (type === 'optics') {
    const dashOffset = -time * 68;
    const focusGlow = 0.45 + 0.35 * Math.sin(time * 4.2);
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Thấu kính hội tụ">
        {/* Principal Optical Axis */}
        <line x1="20" y1="150" x2="380" y2="150" stroke="#475569" strokeWidth="1.8" strokeDasharray="6 4" />
        {/* Converging Convex Lens at x=195 */}
        <path
          d="M 195 46 Q 222 150 195 254 Q 168 150 195 46 Z"
          fill="rgba(56, 189, 248, 0.22)"
          stroke="#38bdf8"
          strokeWidth="3"
        />
        <line x1="195" y1="36" x2="195" y2="264" stroke="#7dd3fc" strokeWidth="1.5" strokeDasharray="3 3" />
        {/* Focal Points F, O, F' */}
        <circle cx="125" cy="150" r="3.5" fill="#fbbf24" />
        <text x="125" y="168" fill="#fde68a" fontSize="12" fontWeight="bold" textAnchor="middle">F</text>
        <text x="203" y="166" fill="#bae6fd" fontSize="12" fontWeight="bold">O</text>
        <circle cx="265" cy="150" r="3.5" fill="#fbbf24" />
        <text x="265" y="168" fill="#fde68a" fontSize="12" fontWeight="bold" textAnchor="middle">F&apos;</text>

        {/* Object AB at x=75 (top B at y=92) */}
        <line x1="75" y1="150" x2="75" y2="92" stroke="#34d399" strokeWidth="4" strokeLinecap="round" />
        <path d="M 69 100 L 75 90 L 81 100" fill="none" stroke="#34d399" strokeWidth="3" />
        <text x="64" y="92" fill="#6ee7b7" fontSize="12" fontWeight="bold">B</text>
        <text x="64" y="165" fill="#6ee7b7" fontSize="12" fontWeight="bold">A</text>

        {/* 3 Refracted Laser Rays converging at Real Image B'(335, 218) */}
        {/* Ray 1: Parallel to axis -> passes through F'(265, 150) to B'(335, 218) */}
        <path d="M 75 92 H 195 L 335 218" fill="none" stroke="#f43f5e" strokeWidth="2.5" opacity="0.45" />
        <path
          d="M 75 92 H 195 L 335 218"
          fill="none"
          stroke="#fda4af"
          strokeWidth="2.8"
          strokeDasharray="10 14"
          strokeDashoffset={dashOffset}
        />
        {/* Ray 2: Through optical center O(195, 150) undeviated to B'(335, 218) */}
        <path d="M 75 92 L 335 218" fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity="0.45" />
        <path
          d="M 75 92 L 335 218"
          fill="none"
          stroke="#fef08a"
          strokeWidth="2.8"
          strokeDasharray="10 14"
          strokeDashoffset={dashOffset}
        />
        {/* Ray 3: Through F(125, 150) -> hits lens at (195, 218) -> emerges parallel to B'(335, 218) */}
        <path d="M 75 92 L 195 218 H 335" fill="none" stroke="#38bdf8" strokeWidth="2.5" opacity="0.45" />
        <path
          d="M 75 92 L 195 218 H 335"
          fill="none"
          stroke="#bae6fd"
          strokeWidth="2.8"
          strokeDasharray="10 14"
          strokeDashoffset={dashOffset}
        />

        {/* Real Inverted Image A'B' at x=335 */}
        <line x1="335" y1="150" x2="335" y2="218" stroke="#c084fc" strokeWidth="4" strokeLinecap="round" />
        <path d="M 329 210 L 335 220 L 341 210" fill="none" stroke="#c084fc" strokeWidth="3" />
        <circle cx="335" cy="218" r="11" fill="#f43f5e" opacity={focusGlow} />
        <text x="347" y="165" fill="#e9d5ff" fontSize="12" fontWeight="bold">A&apos;</text>
        <text x="347" y="224" fill="#e9d5ff" fontSize="12" fontWeight="bold">B&apos;</text>
      </svg>
    );
  }
  if (type === 'wave') {
    const samples = 56;
    const x0 = 28;
    const span = 344;
    const makeWave = (fn: (u: number) => number) =>
      Array.from({ length: samples + 1 }, (_, i) => {
        const u = i / samples;
        const x = (x0 + u * span).toFixed(1);
        const y = (150 - fn(u)).toFixed(1);
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
      }).join(' ');

    const w1 = (u: number) => 34 * Math.sin(u * Math.PI * 4 - time * 3.6);
    const w2 = (u: number) => 26 * Math.sin(u * Math.PI * 4 - time * 3.6 + 0.75);
    const wSum = (u: number) => w1(u) + w2(u);

    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Giao thoa sóng">
        <line x1="20" y1="150" x2="380" y2="150" stroke="#475569" strokeWidth="1.5" strokeDasharray="5 5" />
        {/* Component Waves */}
        <path d={makeWave(w1)} fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.6" />
        <path d={makeWave(w2)} fill="none" stroke="#c084fc" strokeWidth="2" opacity="0.6" />
        {/* Resultant Superposition Wave */}
        <path d={makeWave(wSum)} fill="none" stroke="#fbbf24" strokeWidth="6" opacity="0.2" />
        <path d={makeWave(wSum)} fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" />
        {/* Wavelength indicator */}
        <line x1="88" y1="54" x2="260" y2="54" stroke="#34d399" strokeWidth="2" />
        <path d="M 94 49 L 87 54 L 94 59 M 254 49 L 261 54 L 254 59" fill="none" stroke="#34d399" strokeWidth="2" />
        <text x="174" y="45" fill="#6ee7b7" fontSize="12" fontWeight="bold" textAnchor="middle">
          λ (Bước sóng)
        </text>
        <text x="34" y="272" fill="#94a3b8" fontSize="11" fontFamily="monospace">
          u = u₁ + u₂ (Giao thoa đồng pha)
        </text>
      </svg>
    );
  }
  return (
    <svg className="w-full h-full" viewBox="0 0 400 300" role="img" aria-label="Con lắc">
      {/* Ceiling */}
      <line x1="100" y1="30" x2="300" y2="30" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <path d="M 115 30 L 125 20 M 145 30 L 155 20 M 175 30 L 185 20 M 205 30 L 215 20 M 235 30 L 245 20 M 265 30 L 275 20" stroke="#475569" strokeWidth="2" />

      {/* Motion trajectory arc */}
      <path d="M 115 190 A 180 180 0 0 0 285 190" fill="none" stroke="#334155" strokeWidth="2" strokeDasharray="5 5" />

      {/* Reference dashed vertical line */}
      <line x1="200" y1="30" x2="200" y2="250" stroke="#475569" strokeWidth="1.5" strokeDasharray="6 4" />

      {/* Pivot */}
      <circle cx="200" cy="30" r="6" fill="#38bdf8" />

      {/* Pendulum rod moving */}
      {(() => {
        const angle = Math.sin(frame / 15) * 28;
        const rad = (angle * Math.PI) / 180;
        const length = 180;
        const bobX = 200 + length * Math.sin(rad);
        const bobY = 30 + length * Math.cos(rad);
        const arcR = 54;
        const arcX = 200 + arcR * Math.sin(rad);
        const arcY = 30 + arcR * Math.cos(rad);
        const forceLen = -angle * 1.4;
        const fx = bobX + forceLen * Math.cos(rad);
        const fy = bobY - forceLen * Math.sin(rad);
        return (
          <g>
            {/* Angle arc */}
            <path
              d={`M 200 ${30 + arcR} A ${arcR} ${arcR} 0 0 ${angle >= 0 ? 0 : 1} ${arcX} ${arcY}`}
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2"
            />
            <text x={200 + (angle >= 0 ? 16 : -22)} y="98" fill="#fde68a" fontSize="11" fontWeight="bold">
              α={Math.round(Math.abs(angle))}°
            </text>
            <line x1="200" y1="30" x2={bobX} y2={bobY} stroke="#94a3b8" strokeWidth="3" />
            {/* Restoring force tangent vector */}
            {Math.abs(angle) > 4 && (
              <line x1={bobX} y1={bobY} x2={fx} y2={fy} stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
            )}
            <circle cx={bobX} cy={bobY} r="22" fill="#a855f7" stroke="#e9d5ff" strokeWidth="2" />
            <text x={bobX} y={bobY + 5} fill="#ffffff" fontSize="12" textAnchor="middle" fontWeight="bold">m</text>
            <circle cx={bobX} cy={bobY} r="32" fill="none" stroke="#e879f9" strokeWidth="1.5" opacity="0.55" />
          </g>
        );
      })()}
    </svg>
  );
}
