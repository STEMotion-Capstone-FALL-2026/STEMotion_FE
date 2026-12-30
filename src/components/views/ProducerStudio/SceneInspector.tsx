import React from 'react';
import { SceneData } from '../../../types/stem';
import { getSceneTypeLabel } from '../../../lib/sceneTypeLabels';
import { IllustratedExplainerInspector } from './IllustratedExplainerInspector';
import { LegoInspectorSection } from './LegoInspectorSection';
import { SceneAppearanceControls } from './SceneAppearanceControls';
import { SceneDirectorControls } from './SceneDirectorControls';
import { MathFormulaInspector } from './inspectors/MathFormulaInspector';
import { DataChartInspector } from './inspectors/DataChartInspector';
import { AlgorithmInspector } from './inspectors/AlgorithmInspector';
import { ComposedInspector } from './inspectors/ComposedInspector';
import {
  ChemicalReactionInspector,
  DiagramExplainerInspector,
  GeometrySpaceInspector,
} from './inspectors/ScienceSceneInspectors';
import {
  ComparisonSplitInspector,
  OutroInspector,
  ProcessTimelineInspector,
  StemQuizInspector,
  TitleHeroInspector,
} from './inspectors/LayoutSceneInspectors';

interface SceneInspectorProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  onStartRender?: () => void;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
  disabled?: boolean;
  /** True when the clip has moved past production (IN_QA / APPROVED / PUBLISHED / WITHDRAWN), so edit buttons hide completely. */
  workflowLocked?: boolean;
}

export const SceneInspector: React.FC<SceneInspectorProps> = ({
  selectedScene,
  updateSceneProperty,
  activeLegoPieceId,
  onSelectLegoPiece,
  disabled = false,
  workflowLocked = false,
}) => {
  const renderSceneSpecificInspector = () => {
    switch (selectedScene.type) {
      case 'MATH_FORMULA':
        return <MathFormulaInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'DATA_CHART':
        return <DataChartInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'ALGORITHM_WALKTHROUGH':
        return <AlgorithmInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'CHEMICAL_REACTION':
        return <ChemicalReactionInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'GEOMETRY_SPACE':
        return <GeometrySpaceInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'DIAGRAM_EXPLAINER':
        return <DiagramExplainerInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'ILLUSTRATED_EXPLAINER':
        return <IllustratedExplainerInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'TITLE_HERO':
        return <TitleHeroInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'COMPARISON_SPLIT':
        return <ComparisonSplitInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'PROCESS_TIMELINE':
        return <ProcessTimelineInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'STEM_QUIZ':
        return <StemQuizInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'OUTRO':
        return <OutroInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      case 'COMPOSED':
        return <ComposedInspector scene={selectedScene} updateSceneProperty={updateSceneProperty} />;
      default:
        return null;
    }
  };

  return (
    <aside className="w-[22rem] bg-white border-l border-slate-200 p-4 overflow-y-auto overflow-x-hidden custom-scrollbar text-[13px] h-full min-h-0 shrink-0">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="heading-section">Chỉnh cảnh</h2>
        <span className="badge badge-neutral">{getSceneTypeLabel(selectedScene.type)}</span>
      </div>

      <div className="space-y-4">
        <fieldset disabled={disabled} className={`min-w-0 border-none p-0 m-0 ${disabled ? 'pointer-events-none select-none space-y-4' : 'space-y-4'}`}>
          <div>
            <label htmlFor="scene-inspector-title" className="field-label">Tiêu đề cảnh</label>
            <input
              id="scene-inspector-title"
              type="text"
              value={selectedScene.title}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, title: e.target.value }))}
              className="field"
            />
          </div>

          {!workflowLocked && (
            <>
              <SceneDirectorControls
                selectedScene={selectedScene}
                updateSceneProperty={updateSceneProperty}
              />

              <LegoInspectorSection
                selectedScene={selectedScene}
                updateSceneProperty={updateSceneProperty}
                activeLegoPieceId={activeLegoPieceId}
                onSelectLegoPiece={onSelectLegoPiece}
              />

              <SceneAppearanceControls
                selectedScene={selectedScene}
                onChange={(patch) => updateSceneProperty((scene) => ({ ...scene, ...patch }))}
              />
            </>
          )}
        </fieldset>

        <fieldset disabled={disabled} className={`min-w-0 border-none p-0 m-0 ${disabled ? 'pointer-events-none select-none' : ''}`}>
          <label htmlFor="scene-inspector-narration" className="field-label">Lời thoại</label>
          <textarea
            id="scene-inspector-narration"
            rows={3}
            value={selectedScene.narration}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, narration: e.target.value }))}
            className="field"
          />
        </fieldset>

        <fieldset
          disabled={disabled}
          className={`min-w-0 border-none p-0 m-0 ${disabled ? 'pointer-events-none select-none space-y-4' : 'space-y-4'} ${workflowLocked ? '[&_button:not([role=combobox]):not([aria-pressed])]:hidden [&_[data-edit-action]]:hidden' : ''}`}
        >
          {renderSceneSpecificInspector()}

        </fieldset>
      </div>

    </aside>
  );
};
