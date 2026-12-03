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
                      strokeDashoffset={-time * 36}
                    />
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
                            r={radius}
                            fill="#713f12"
                            stroke="#fbbf24"
                            strokeWidth="3.5"
                          />
                          <path
                            d={`M ${cx - d} ${y - d} L ${cx + d} ${y + d} M ${cx - d} ${y + d} L ${cx + d} ${y - d}`}
                            stroke="#fde68a"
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
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Mạch điện kín">
        <path d={wire} fill="none" stroke="#64748b" strokeWidth="5" />
        <path d={wire} fill="none" stroke="#67e8f9" strokeWidth="3"
          strokeDasharray="6 22" strokeDashoffset={-time * 32} />
        <path d="M 64 146 H 116 M 76 158 H 104" stroke="#fbbf24" strokeWidth="5" />
        <circle cx="300" cy="150" r="25" fill="#713f12" stroke="#fbbf24" strokeWidth="4" />
        <path d="m 283 133 34 34 m -34 0 34 -34" stroke="#fde68a" strokeWidth="3" />
      </svg>
    );
  }
  if (type === 'atom') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Minh họa nguyên tử">
        <g transform="translate(200 150)">
          <ellipse rx="124" ry="72" fill="none" stroke="#64748b" strokeWidth="3" />
          <circle r="20" fill="#a855f7" />
          <circle cx={124 * Math.cos(time * 2)} cy={72 * Math.sin(time * 2)} r="8" fill="#38bdf8" />
        </g>
      </svg>
    );
  }
  if (type === 'cell') {
    return (
      <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Minh họa tế bào">
        <ellipse cx="200" cy="150" rx="145" ry="94" fill="#134e4a" stroke="#5eead4" strokeWidth="5" />
        <ellipse cx="185" cy="145" rx="43" ry="35" fill="#7e22ce" stroke="#c084fc" strokeWidth="3" />
        <circle cx="179" cy="147" r="11" fill="#e9d5ff" />
        {[0, 1, 2, 3, 4, 5].map(i => (
          <circle key={i} cx={200 + Math.cos(i + time * 0.12) * 100}
            cy={150 + Math.sin(i + time * 0.12) * 60} r="5" fill="#99f6e4" />
        ))}
      </svg>
    );
  }
  return (
    <svg className="w-full h-full" viewBox="0 0 400 300" role="img" aria-label="Con lắc">
      {/* Ceiling */}
      <line x1="100" y1="30" x2="300" y2="30" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      
      {/* Pivot */}
      <circle cx="200" cy="30" r="6" fill="#38bdf8" />
      
      {/* Pendulum rod moving */}
      {(() => {
        const angle = Math.sin(frame / 15) * 28;
        const rad = (angle * Math.PI) / 180;
        const length = 180;
        const bobX = 200 + length * Math.sin(rad);
        const bobY = 30 + length * Math.cos(rad);
        return (
          <g>
            <line x1="200" y1="30" x2={bobX} y2={bobY} stroke="#94a3b8" strokeWidth="3" strokeDasharray="4 2" />
            <circle cx={bobX} cy={bobY} r="22" fill="#a855f7" className="filter drop-shadow-[0_0_12px_rgba(168,85,247,0.8)]" />
            <text x={bobX} y={bobY + 5} fill="#ffffff" fontSize="11" textAnchor="middle" fontWeight="bold">m</text>
            <circle cx={bobX} cy={bobY} r="32" fill="none" stroke="#e879f9" strokeWidth="1.5" opacity="0.6" />
          </g>
        );
      })()}
    
      {/* Reference dashed vertical line */}
      <line x1="200" y1="30" x2="200" y2="250" stroke="#475569" strokeWidth="1.5" strokeDasharray="6 4" />
    </svg>
  );
}
