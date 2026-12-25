import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, MessageSquare } from 'lucide-react';
import type { SceneData } from '../../types/stem';
import { getSceneTypeLabel } from '../../lib/sceneTypeLabels';
import { formatSeconds } from '../../lib/format';
import { Menu } from '../ui/Menu';
import type { MenuItem } from '../ui/Menu';

interface SceneListProps {
  scenes: SceneData[];
  activeId?: string;
  onSelect: (sceneId: string) => void;
  /** How many of the reviewer's notes are on a scene. */
  notesOf?: (sceneId: string) => number;
  /** Set when the order may change: cards can be dragged, and moved from their menu. */
  onReorder?: (from: number, to: number) => void;
  /** More actions for a card's "⋯" menu. */
  menuOf?: (scene: SceneData) => MenuItem[];
  /** A control in place of the plain "18 giây". */
  lengthOf?: (scene: SceneData) => React.ReactNode;
  /** Only the numbers, to leave the width to the columns next to it. */
  compact?: boolean;
}

/** The scenes of a script, the same cards for Writer, Reviewer and Producer. */
export const SceneList: React.FC<SceneListProps> = ({ scenes, activeId, onSelect, notesOf, onReorder, menuOf, lengthOf, compact = false }) => {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    list.current?.querySelector<HTMLElement>('[data-active-scene="true"]')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [activeId]);

  const endDrag = () => { setFrom(null); setOver(null); };

  return (
    <ul ref={list} aria-label="Các cảnh" className={`custom-scrollbar min-h-0 flex-1 overflow-y-auto ${compact ? 'space-y-1' : 'space-y-2 pr-1'}`}>
      {scenes.map((scene, index) => {
        const active = scene.id === activeId;
        const name = `Cảnh ${index + 1}: ${scene.title}`;
        const notes = notesOf?.(scene.id) ?? 0;
        if (compact) {
          return (
            <li key={scene.id} data-active-scene={active}>
              <button type="button" aria-current={active ? 'true' : undefined} aria-label={name} title={name} onClick={() => onSelect(scene.id)} className="tab relative h-10 w-10 px-0">
                {index + 1}
                {notes > 0 && <span aria-label={`${notes} nhận xét`} className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-600" />}
              </button>
            </li>
          );
        }
        const items: (MenuItem | false)[] = [
          Boolean(onReorder) && index > 0 && { label: 'Chuyển lên', icon: ArrowUp, onSelect: () => onReorder!(index, index - 1) },
          Boolean(onReorder) && index < scenes.length - 1 && { label: 'Chuyển xuống', icon: ArrowDown, onSelect: () => onReorder!(index, index + 1) },
          ...(menuOf?.(scene) ?? []),
        ];
        const look = from === index ? 'border-dashed border-brand-400 opacity-50'
          : over === index ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-400'
          : active ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
          : 'border-slate-200 bg-white hover:border-slate-400';
        return (
          <li key={scene.id} data-scene-card-id={scene.id} data-active-scene={active} draggable={Boolean(onReorder)} className={`relative rounded-lg border transition-colors ${look}`}
            onDragStart={(event) => { if (!onReorder) return; setFrom(index); event.dataTransfer.effectAllowed = 'move'; }}
            onDragOver={(event) => { if (!onReorder) return; event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setOver(index === from ? null : index); }}
            onDragEnd={endDrag}
            onDrop={(event) => { if (!onReorder) return; event.preventDefault(); if (from !== null && from !== index) onReorder(from, index); endDrag(); }}>
            <div role="button" tabIndex={0} aria-label={name} aria-current={active ? 'true' : undefined} onClick={() => onSelect(scene.id)}
              onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(scene.id); } }}
              className="cursor-pointer select-none rounded-lg px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
              <div className="flex h-8 items-center gap-2 text-[13px] text-slate-600">
                {onReorder && <span title="Kéo để đổi thứ tự cảnh" className="-ml-1.5 cursor-grab text-slate-400 active:cursor-grabbing"><GripVertical aria-hidden="true" className="h-4 w-4" /></span>}
                <span className={`grid h-6 min-w-6 place-items-center rounded-md px-1 font-semibold ${active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800'}`}>{index + 1}</span>
                {!lengthOf && <span>{formatSeconds((scene.durationInFrames || 150) / 30)}</span>}
                {notes > 0 && <span className="badge badge-warn" title={`${notes} nhận xét của Reviewer`}><MessageSquare aria-hidden="true" className="h-3.5 w-3.5" /> {notes}</span>}
              </div>
              <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900">{scene.title}</p>
              <p className="truncate text-[13px] text-slate-600">{getSceneTypeLabel(scene.type)}</p>
            </div>
            <div className="absolute right-1.5 top-2 flex items-center gap-1">
              {lengthOf?.(scene)}
              <Menu label={`Thao tác với cảnh ${index + 1}`} items={items} />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
