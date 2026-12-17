import React, { useState } from 'react';
import { Loader2, Lock, Volume2 } from 'lucide-react';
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
  onSpeakScene?: (scene: SceneData) => void | Promise<void>;
  isSpeakingScene?: boolean;
  isLoadingTts?: boolean;
  hasServerTtsAudio?: boolean;
}

export const SceneInspector: React.FC<SceneInspectorProps> = ({
  selectedScene,
  updateSceneProperty,
  activeLegoPieceId,
  onSelectLegoPiece,
  disabled = false,
  workflowLocked = false,
  onSpeakScene,
  isSpeakingScene,
  isLoadingTts = false,
  hasServerTtsAudio = false,
}) => {
  const [localIsSpeaking, setLocalIsSpeaking] = useState(false);
  const isSpeaking = isSpeakingScene !== undefined ? isSpeakingScene : localIsSpeaking;

  const handleSpeak = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onSpeakScene) {
      void onSpeakScene(selectedScene);
      return;
    }
    if (!('speechSynthesis' in window)) return;
    if (localIsSpeaking) {
      window.speechSynthesis.cancel();
      setLocalIsSpeaking(false);
      return;
    }
    const text = selectedScene?.narration?.trim();
    if (!text) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.onend = () => setLocalIsSpeaking(false);
    utterance.onerror = () => setLocalIsSpeaking(false);
    setLocalIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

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
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
        <span className="font-bold text-slate-800 text-[13px] whitespace-nowrap shrink-0">
          Props Inspector
        </span>
        <span
          className="px-2 py-0.5 rounded bg-brand-100 text-brand-700 text-xs font-bold truncate min-w-0"
          title={selectedScene.type}
        >
          {getSceneTypeLabel(selectedScene.type)}
        </span>
      </div>

      {disabled && (
        <div className="mb-4 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[13px] flex items-center gap-2">
          <Lock className="w-[18px] h-[18px] text-amber-600 shrink-0" />
          <span className="font-medium">Bản dựng đang khóa. Các thuộc tính ở chế độ chỉ đọc.</span>
        </div>
      )}

      <div className="space-y-4">
        <fieldset disabled={disabled} className={`border-none p-0 m-0 ${disabled ? 'opacity-65 pointer-events-none select-none space-y-4' : 'space-y-4'}`}>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Tiêu đề phân cảnh:</label>
            <input
              type="text"
              value={selectedScene.title}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, title: e.target.value }))}
              className="w-full p-2 border border-slate-200 rounded-lg text-[13px] font-semibold focus:outline-none focus:border-brand-500"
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

        <div>
          <div className="font-bold text-slate-700 mb-1 flex items-center justify-between">
            <span>Lời thoại đọc (TTS Voiceover):</span>
            <button
              type="button"
              disabled={isLoadingTts}
              onClick={handleSpeak}
              className={`text-[13px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded transition-colors cursor-pointer disabled:opacity-60 ${
                isSpeaking
                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                  : hasServerTtsAudio
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-brand-50 text-brand-600 hover:bg-brand-100'
              }`}
              title={
                hasServerTtsAudio
                  ? 'Nghe giọng đọc TTS thật (đã gắn vào trình phát, đồng bộ với bản render)'
                  : 'Tải & nghe thử giọng đọc TTS thật từ máy chủ Render (tự động dùng giọng trình duyệt nếu máy chủ tắt)'
              }
            >
              {isLoadingTts ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span>
                {isLoadingTts
                  ? 'Đang tải TTS…'
                  : isSpeaking
                    ? 'Dừng đọc'
                    : hasServerTtsAudio
                      ? 'Nghe giọng TTS'
                      : 'Nghe thử giọng'}
              </span>
            </button>
          </div>
          <fieldset disabled={disabled} className={`border-none p-0 m-0 ${disabled ? 'opacity-65 pointer-events-none select-none' : ''}`}>
            <textarea
              rows={3}
              value={selectedScene.narration}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, narration: e.target.value }))}
              className="w-full p-2 border border-slate-200 rounded-lg text-[13px] leading-relaxed focus:outline-none focus:border-brand-500"
            />
          </fieldset>
        </div>

        <fieldset
          disabled={disabled}
          className={`border-none p-0 m-0 ${disabled ? 'opacity-65 pointer-events-none select-none space-y-4' : 'space-y-4'} ${workflowLocked ? '[&_button]:hidden' : ''}`}
        >
          {renderSceneSpecificInspector()}

          {!workflowLocked && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[13px] text-slate-600">
              Chưa hỗ trợ chọn giọng đọc riêng cho từng cảnh. Thay đổi nội dung lời dẫn được lưu tự động.
            </div>
          )}
        </fieldset>
      </div>

      {!workflowLocked && (
        <p className="pt-3 text-[13px] text-slate-500">Theo dõi trạng thái lưu ở phía trên trước khi gửi duyệt hoặc kết xuất MP4.</p>
      )}
    </aside>
  );
};
