import React from 'react';
import { Copy, Library, Trash2 } from 'lucide-react';
import { SceneData } from '../../../types/stem';
import { formatSeconds } from '../../../lib/format';
import { SceneList } from '../../scenes/SceneList';
import { Select } from '../../ui/Select';

interface SceneListColumnProps {
  scenes: SceneData[];
  activeSceneId: string;
  onSelectScene: (id: string) => void;
  onDeleteScene: (id: string) => void;
  onReorderScenes: (fromIndex: number, toIndex: number) => void;
  onDuplicateScene: (scene: SceneData) => void;
  onChangeDuration: (sceneId: string, seconds: number) => void;
  onOpenTemplateCatalog: () => void;
  disabled?: boolean;
  /**
   * The approved script fixes which scenes there are and their order: a producer edits each
   * scene's properties only. Hides add, reorder, duplicate and delete, which would be refused.
   */
  structureLocked?: boolean;
}

const LENGTHS = [3, 4, 5, 6, 7, 8, 10, 12, 15, 20];

export const SceneListColumn: React.FC<SceneListColumnProps> = ({
  scenes, activeSceneId, onSelectScene, onDeleteScene, onReorderScenes, onDuplicateScene, onChangeDuration, onOpenTemplateCatalog,
  disabled = false, structureLocked = false,
}) => {
  const canRestructure = !disabled && !structureLocked;
  return (
    <aside className="flex h-full min-h-0 w-72 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white p-4 text-sm">
      <div className="mb-3">
        <h2 className="heading-section">Phân cảnh ({scenes.length})</h2>
        {structureLocked && <p data-testid="scene-order-locked" className="text-[13px] text-slate-600">Thứ tự theo kịch bản đã duyệt</p>}
      </div>
      <SceneList scenes={scenes} activeId={activeSceneId} onSelect={onSelectScene} onReorder={canRestructure ? onReorderScenes : undefined}
        menuOf={canRestructure ? (scene) => [
          { label: 'Nhân bản cảnh', icon: Copy, onSelect: () => onDuplicateScene(scene) },
          { label: 'Xóa cảnh', icon: Trash2, danger: true, onSelect: () => onDeleteScene(scene.id) },
        ] : undefined}
        lengthOf={(scene) => {
          const seconds = Math.round((scene.durationInFrames || 150) / 30);
          return (
            <Select size="sm" search={false} className="w-24" value={seconds} disabled={disabled} aria-label={`Thời lượng cảnh ${scene.title}`} title={disabled ? 'Bản dựng đang khóa' : 'Thời lượng cảnh'} onChange={(e) => onChangeDuration(scene.id, Number(e.target.value))}>
              {[...new Set([...LENGTHS, seconds])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{formatSeconds(n)}</option>)}
            </Select>
          );
        }} />
      {canRestructure && <button type="button" onClick={onOpenTemplateCatalog} className="btn btn-secondary mt-3 w-full"><Library aria-hidden="true" className="h-4 w-4" /> Thêm cảnh từ mẫu</button>}
    </aside>
  );
};
