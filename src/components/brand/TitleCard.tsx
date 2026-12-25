import React from 'react';

type Field = { bg: string; ink: string; sub: string; tick: string };

/**
 * Each subject's fields for a video's title card: a dark one (index 0) and a light one (index 1).
 * The dashboard picks one by the project's status; elsewhere the title picks, so a page of cards
 * from one subject does not read as a single block. Background, title ink, subject ink, accent.
 */
export const TITLE_CARD_FIELDS: Record<string, Field[]> = {
  Physics: [
    { bg: '#0F2A33', ink: '#E8F3F1', sub: '#8FB8BE', tick: '#3FB1C7' },
    { bg: '#E3F3F6', ink: '#0E3440', sub: '#3C7482', tick: '#1B8AA0' },
  ],
  Math: [
    { bg: '#1C2433', ink: '#EEF1F6', sub: '#9AA6B8', tick: '#F5B83D' },
    { bg: '#FFF6DD', ink: '#3D2E05', sub: '#8A6A12', tick: '#D9980F' },
  ],
  Chemistry: [
    { bg: '#3A1E12', ink: '#FCEEE6', sub: '#D7A58C', tick: '#F08A5D' },
    { bg: '#FFF0E6', ink: '#5A2611', sub: '#A35A36', tick: '#E0703F' },
  ],
  Biology: [
    { bg: '#12301F', ink: '#E7F4EC', sub: '#8EBC9F', tick: '#5CC28A' },
    { bg: '#E6F4EA', ink: '#173F2A', sub: '#4F7D60', tick: '#3E9B63' },
  ],
  ComputerScience: [
    { bg: '#161B26', ink: '#EDF0F5', sub: '#8E98AA', tick: '#7CC4D4' },
    { bg: '#EEF1F4', ink: '#18202B', sub: '#5B6675', tick: '#1B6C80' },
  ],
};

export type TitleCardTone = 'dark' | 'light';

/** The requested tone's field; without one, the same title always picks the same field. */
export const pickField = (subject: string, title: string, tone?: TitleCardTone): Field => {
  const fields = TITLE_CARD_FIELDS[subject] ?? TITLE_CARD_FIELDS.ComputerScience;
  if (tone) return fields[tone === 'dark' ? 0 : 1];
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) | 0;
  return fields[Math.abs(hash) % fields.length];
};

/** A line drawing of the subject, set in the card's upper right. */
const Motif: React.FC<{ subject: string; color: string }> = ({ subject, color }) => {
  const common = { fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (subject) {
    case 'Physics':
      return (
        <g {...common}>
          <path d="M14 18 H44 l4 -6 l6 12 l6 -12 l6 12 l4 -6 H106 V62 H74" />
          <path d="M62 54 V70 M68 58 V66" />
          <path d="M62 62 H14 V18" />
          <circle cx="34" cy="62" r="7" />
          <path d="M29 57 l10 10 M39 57 l-10 10" />
        </g>
      );
    case 'Math':
      return (
        <g {...common}>
          <path d="M30 64 H90 V22 Z" />
          <path d="M82 64 V56 H90" />
          <path d="M30 64 V74 H90 V64" opacity="0.6" />
          <path d="M90 22 H108 V64 H90" opacity="0.6" />
          <path d="M44 50 a8 8 0 0 1 4 6" />
        </g>
      );
    case 'Chemistry':
      return (
        <g {...common}>
          <path d="M60 10 L84 24 V52 L60 66 L36 52 V24 Z" />
          <circle cx="60" cy="38" r="12" />
          <path d="M84 24 L104 14 M36 52 L16 62" />
          <circle cx="106" cy="13" r="3" />
          <circle cx="14" cy="63" r="3" />
        </g>
      );
    case 'Biology':
      return (
        <g {...common}>
          <path d="M22 66 C22 30 50 12 100 12 C100 52 74 70 22 66 Z" />
          <path d="M22 66 L84 26" />
          <path d="M44 52 L42 38 M58 43 L56 28 M70 35 L70 22 M52 48 L66 52 M64 40 L80 42" />
        </g>
      );
    default:
      return (
        <g {...common}>
          <path d="M38 22 L18 40 L38 58 M82 22 L102 40 L82 58 M68 16 L52 64" />
        </g>
      );
  }
};

interface TitleCardProps {
  subject: string;
  subjectLabel: string;
  title: string;
  /** One tick per scene along the bottom edge (at most 12 are drawn). */
  scenes?: number;
  /** Badges laid over the card (stage, duration). */
  children?: React.ReactNode;
  className?: string;
  /** Only the field and the drawing, centred; the caller sets the title beside the card. */
  bare?: boolean;
  /** Dark or light field; left out, the title picks one. */
  tone?: TitleCardTone;
}

/**
 * A 16:9 title card standing in for a project's thumbnail: the subject's field and drawing,
 * the lesson title, one tick per scene. Used on the dashboard and the login screen.
 */
export const TitleCard: React.FC<TitleCardProps> = ({ subject, subjectLabel, title, scenes = 0, children, className = '', bare = false, tone }) => {
  const field = pickField(subject, title, tone);
  if (bare) {
    return (
      <div className={`relative aspect-video w-full overflow-hidden rounded-xl ${className}`} style={{ background: field.bg }}>
        <svg aria-hidden="true" viewBox="0 0 120 80" className="absolute inset-0 m-auto h-[62%] w-[62%]">
          <Motif subject={subject} color={field.tick} />
        </svg>
      </div>
    );
  }
  return (
    <div className={`relative aspect-video w-full overflow-hidden rounded-xl ${className}`} style={{ background: field.bg }}>
      <svg aria-hidden="true" viewBox="0 0 120 80" className="absolute right-3.5 top-9 w-[28%] max-w-[120px]" style={{ opacity: 0.85 }}>
        <Motif subject={subject} color={field.tick} />
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-end p-4 pb-5">
        <span className="text-[13px] font-medium" style={{ color: field.sub }}>
          {subjectLabel}
        </span>
        <span className="mt-1 text-lg font-semibold leading-snug line-clamp-2" style={{ color: field.ink }}>
          {title}
        </span>
      </div>
      {scenes > 0 && (
        <div aria-hidden="true" className="absolute left-4 right-4 bottom-2.5 flex gap-1">
          {Array.from({ length: Math.min(scenes, 12) }, (_, i) => (
            <span key={i} className="h-1 flex-1 rounded-full" style={{ background: field.tick, opacity: i === 0 ? 1 : 0.4 }} />
          ))}
        </div>
      )}
      {children}
    </div>
  );
};
