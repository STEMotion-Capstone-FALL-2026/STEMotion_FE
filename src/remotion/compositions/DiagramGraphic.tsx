import React from 'react';
import type { DiagramExplainerProps } from '../../types/stem';

export function DiagramGraphic({ type, frame, fps }: {
  type: DiagramExplainerProps['svgType'];
  frame: number;
  fps: number;
}) {
  const time = frame / fps;
  if (type === 'circuit') {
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
