import { quizOptions } from '../../../lib/quizOptions';
import { SceneAppearanceControls } from './SceneAppearanceControls';
import React, { useState } from 'react';
import { Mic, Send, BarChart2, Plus, Trash2, Code2, HelpCircle, Layers, CheckCircle2, Award, Sparkles, X, Save, Check, Volume2, Lock } from 'lucide-react';
import { SceneData, DataChartProps, DiagramExplainerProps } from '../../../types/stem';
import { IllustratedExplainerInspector } from './IllustratedExplainerInspector';
import { LegoInspectorSection } from './LegoInspectorSection';

interface SceneInspectorProps {
  selectedScene: SceneData;
  updateSceneProperty: (updater: (s: any) => any) => void;
  onStartRender?: () => void;
  activeLegoPieceId?: string | null;
  onSelectLegoPiece?: (pieceId: string | null) => void;
  disabled?: boolean;
}

export const SceneInspector: React.FC<SceneInspectorProps> = ({
  selectedScene,
  updateSceneProperty,
  onStartRender,
  activeLegoPieceId,
  onSelectLegoPiece,
  disabled = false,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const updateChartPoint = (index: number, patch: Partial<DataChartProps['dataPoints'][number]>) =>
    updateSceneProperty((scene: SceneData) => scene.type === 'DATA_CHART' ? {
      ...scene, dataPoints: scene.dataPoints.map((point, i) => i === index ? { ...point, ...patch } : point),
    } : scene);

  const updateDiagramLabel = (index: number, patch: Partial<DiagramExplainerProps['labels'][number]>) =>
    updateSceneProperty((scene: SceneData) => scene.type === 'DIAGRAM_EXPLAINER' ? {
      ...scene, labels: scene.labels.map((label, i) => i === index ? { ...label, ...patch } : label),
    } : scene);

  const updateMathStep = (index: number, patch: Partial<{ label: string; latexSnippet: string; explanation: string }>) =>
    updateSceneProperty((s: SceneData) => s.type === 'MATH_FORMULA' ? {
      ...s, steps: s.steps.map((step, i) => i === index ? { ...step, ...patch } : step),
    } : s);

  const updateFirstAlgorithmStep = (patch: Partial<{ variableState: string; note: string }>) =>
    updateSceneProperty((scene: SceneData) => {
      if (scene.type !== 'ALGORITHM_WALKTHROUGH') return scene;
      const [first = { lineHighlight: 1, variableState: '', note: '' }, ...rest] = scene.steps || [];
      return { ...scene, steps: [{ ...first, ...patch }, ...rest] };
    });

  const handleSpeak = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = selectedScene?.narration?.trim();
    if (!text) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <aside className="w-80 bg-white border-l border-slate-200 p-4 overflow-y-auto custom-scrollbar text-xs h-full min-h-0 shrink-0">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
        <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
          Live Props Inspector
        </span>
        <span className="px-2 py-0.5 rounded bg-blue-100 text-brand-700 font-mono text-[10px] font-bold">
          {selectedScene.type}
        </span>
      </div>

      {disabled && (
        <div className="mb-4 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-medium">Bản dựng đang khóa. Các thuộc tính ở chế độ chỉ đọc.</span>
        </div>
      )}

      <fieldset disabled={disabled} className={`border-none p-0 m-0 ${disabled ? 'opacity-65 pointer-events-none select-none space-y-4' : 'space-y-4'}`}>
        {/* Tiêu đề phân cảnh */}
        <div>
          <label className="font-bold text-slate-700 block mb-1">Tiêu đề phân cảnh:</label>
          <input
            type="text"
            value={selectedScene.title}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, title: e.target.value }))}
            className="w-full p-2 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:border-brand-500"
          />
        </div>

        {/* BẢNG QUẢN LÝ & TÁCH KHỐI LEGO (MODULAR REMOTION COMPONENTS) */}
        <LegoInspectorSection
          selectedScene={selectedScene}
          updateSceneProperty={updateSceneProperty}
          activeLegoPieceId={activeLegoPieceId}
          onSelectLegoPiece={onSelectLegoPiece}
        />

        <SceneAppearanceControls
          selectedScene={selectedScene}
          onChange={patch => updateSceneProperty(scene => ({ ...scene, ...patch }))}
        />

        {/* Lời thoại Thuyết minh */}
        <div>
          <label className="font-bold text-slate-700 block mb-1 flex items-center justify-between">
            <span>Lời thoại đọc (TTS Voiceover):</span>
            <button
              type="button"
              onClick={handleSpeak}
              className={`text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5 rounded transition-colors cursor-pointer ${
                isSpeaking
                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                  : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
              }`}
              title="Bấm để nghe thử giọng đọc AI tiếng Việt của phân cảnh này"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isSpeaking ? 'Dừng đọc' : 'Nghe thử giọng'}</span>
            </button>
          </label>
          <textarea
            rows={3}
            value={selectedScene.narration}
            onChange={(e) => updateSceneProperty((s) => ({ ...s, narration: e.target.value }))}
            className="w-full p-2 border border-slate-200 rounded-lg text-xs leading-relaxed focus:outline-none focus:border-brand-500"
          />
        </div>

        {/* Sửa công thức KaTeX nếu là MATH_FORMULA */}
        {selectedScene.type === 'MATH_FORMULA' && (
          <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl space-y-3">
            <span className="font-bold text-blue-900 block text-[11px]">
              Công Thức Cốt Lõi (Main Equation):
            </span>
            <textarea
              rows={2}
              value={(selectedScene as any).latex}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, latex: e.target.value }))}
              className="w-full p-2 border border-blue-300 rounded-lg font-mono text-xs text-blue-800 bg-white"
            />
            <p className="text-[10px] text-blue-600">
              * Nhập mã LaTeX (VD: <code>\sqrt&#123;...&#125;</code>, <code>x_1 + x_2 = -b/a</code>).
            </p>

            {/* Danh sách các bước triển khai con (Sub-components) */}
            <div className="pt-2 border-t border-blue-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-blue-950 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-blue-600" />
                  <span>Các Bước Diễn Giải ({((selectedScene as any).steps || []).length} bước):</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    updateSceneProperty((s: SceneData) => {
                      if (s.type !== 'MATH_FORMULA') return s;
                      const curSteps = s.steps || [];
                      const nextNum = curSteps.length + 1;
                      return {
                        ...s,
                        steps: [
                          ...curSteps,
                          {
                            label: `Bước ${nextNum}`,
                            latexSnippet: `x_${nextNum} = ...`,
                            explanation: 'Mô tả diễn giải chi tiết cho bước này...',
                          },
                        ],
                      };
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold hover:bg-blue-700 flex items-center gap-1"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <span>Thêm Bước</span>
                </button>
              </div>

              {((selectedScene as any).steps || []).map((st: any, idx: number) => (
                <div key={idx} className="p-2 bg-white border border-blue-200 rounded-lg space-y-1.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-blue-700 font-mono">BƯỚC {idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => {
                        updateSceneProperty((s: SceneData) => {
                          if (s.type !== 'MATH_FORMULA') return s;
                          const curSteps = s.steps || [];
                          return {
                            ...s,
                            steps: curSteps.filter((_: any, i: number) => i !== idx),
                          };
                        });
                      }}
                      className="text-slate-400 hover:text-rose-600 text-[10px]"
                      title="Xóa bước này"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      placeholder="Nhãn bước (VD: Chiều dài dây)"
                      value={st.label || ''}
                      onChange={(e) => {
                        updateMathStep(idx, { label: e.target.value });
                      }}
                      className="p-1 border border-slate-200 rounded text-[11px] bg-slate-50"
                    />
                    <input
                      type="text"
                      placeholder="LaTeX (VD: l (m))"
                      value={st.latexSnippet || ''}
                      onChange={(e) => {
                        updateMathStep(idx, { latexSnippet: e.target.value });
                      }}
                      className="p-1 border border-slate-200 rounded text-[11px] font-mono bg-slate-50 text-blue-900"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Lời giải thích ngắn gọn..."
                    value={st.explanation || ''}
                    onChange={(e) => {
                      updateMathStep(idx, { explanation: e.target.value });
                    }}
                    className="w-full p-1 border border-slate-200 rounded text-[11px] bg-slate-50 text-slate-700"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sửa biểu đồ nếu là DATA_CHART */}
        {selectedScene.type === 'DATA_CHART' && (
          <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2">
            <span className="font-bold text-emerald-900 block text-[11px]">
              Số liệu các cột biểu đồ (Data Points):
            </span>
            {(selectedScene as any).dataPoints?.map((dp: any, i: number) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={dp.label}
                  onChange={(e) => {
                    updateChartPoint(i, { label: e.target.value });
                  }}
                  className="flex-1 p-1.5 border border-slate-200 rounded text-xs bg-white"
                />
                <input
                  type="number"
                  step="0.1"
                  value={dp.value}
                  onChange={(e) => {
                    updateChartPoint(i, { value: parseFloat(e.target.value) || 0 });
                  }}
                  className="w-16 p-1.5 border border-slate-200 rounded text-xs font-mono text-right bg-white"
                />
              </div>
            ))}
          </div>
        )}

        {/* Sửa Code nếu là ALGORITHM */}
        {selectedScene.type === 'ALGORITHM_WALKTHROUGH' && (
          <div className="p-3 bg-slate-900 text-white rounded-xl space-y-2">
            <span className="font-bold text-emerald-400 block text-[11px] font-mono">
              Mã nguồn thuật toán:
            </span>
            <textarea
              rows={4}
              value={(selectedScene as any).codeSnippet}
              onChange={(e) => updateSceneProperty((s) => ({ ...s, codeSnippet: e.target.value }))}
              className="w-full p-2 bg-slate-950 border border-slate-800 rounded font-mono text-[11px] text-emerald-300"
            />
          </div>
        )}

        {/* Sửa Phản ứng nếu là CHEMICAL_REACTION */}
        {selectedScene.type === 'CHEMICAL_REACTION' && (
          <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-2">
            <span className="font-bold text-rose-950 block text-[11px]">
              Phương Trình Hóa Học & Phản Ứng:
            </span>
            <div>
              <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Mã LaTeX Phương Trình:</span>
              <input
                type="text"
                value={(selectedScene as any).equation || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, equation: e.target.value }))}
                className="w-full p-1.5 border border-rose-300 rounded text-xs font-mono bg-white text-rose-900"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Chất tham gia:</span>
              <input
                type="text"
                value={(selectedScene as any).reactants || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, reactants: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Sản phẩm thu được:</span>
              <input
                type="text"
                value={(selectedScene as any).products || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, products: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold block mb-0.5">Hiện tượng quan sát:</span>
              <textarea
                rows={2}
                value={(selectedScene as any).observation || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, observation: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
          </div>
        )}

        {/* Sửa So Sánh nếu là COMPARISON_SPLIT */}
        {selectedScene.type === 'COMPARISON_SPLIT' && (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-950 block text-[11px]">
                Thông Số So Sánh Đối Chiếu:
              </span>
            </div>

            {/* Cột A */}
            <div className="p-2 bg-blue-50/60 border border-blue-200 rounded-lg space-y-1.5">
              <span className="text-[10px] text-blue-800 font-bold block">Chủ Đề A (Cột Trái):</span>
              <input
                type="text"
                placeholder="Tiêu đề Cột A"
                value={(selectedScene as any).topicA?.title || ''}
                onChange={(e) =>
                  updateSceneProperty((s) => ({
                    ...s,
                    topicA: { ...(s as any).topicA, title: e.target.value },
                  }))
                }
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
              />
              <span className="text-[9px] text-slate-500 font-semibold block">Gạch đầu dòng (Mỗi dòng 1 ý):</span>
              <textarea
                rows={3}
                placeholder="Nhập các đặc trưng, mỗi dòng 1 ý..."
                value={((selectedScene as any).topicA?.points || []).join('\n')}
                onChange={(e) => {
                  const points = e.target.value.split('\n');
                  updateSceneProperty((s) => ({
                    ...s,
                    topicA: { ...(s as any).topicA, points },
                  }));
                }}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white leading-relaxed"
              />
            </div>

            {/* Cột B */}
            <div className="p-2 bg-amber-50/60 border border-amber-200 rounded-lg space-y-1.5">
              <span className="text-[10px] text-amber-800 font-bold block">Chủ Đề B (Cột Phải):</span>
              <input
                type="text"
                placeholder="Tiêu đề Cột B"
                value={(selectedScene as any).topicB?.title || ''}
                onChange={(e) =>
                  updateSceneProperty((s) => ({
                    ...s,
                    topicB: { ...(s as any).topicB, title: e.target.value },
                  }))
                }
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
              />
              <span className="text-[9px] text-slate-500 font-semibold block">Gạch đầu dòng (Mỗi dòng 1 ý):</span>
              <textarea
                rows={3}
                placeholder="Nhập các đặc trưng, mỗi dòng 1 ý..."
                value={((selectedScene as any).topicB?.points || []).join('\n')}
                onChange={(e) => {
                  const points = e.target.value.split('\n');
                  updateSceneProperty((s) => ({
                    ...s,
                    topicB: { ...(s as any).topicB, points },
                  }));
                }}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white leading-relaxed"
              />
            </div>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Kết Luận Sư Phạm:</span>
              <textarea
                rows={2}
                value={(selectedScene as any).conclusion || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, conclusion: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
          </div>
        )}

        {/* Sửa Chu Trình nếu là PROCESS_TIMELINE */}
        {selectedScene.type === 'PROCESS_TIMELINE' && (
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
            <span className="font-bold text-emerald-950 block text-[11px]">
              Thông Số Chu Trình & Tiến Trình:
            </span>
            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tên Chu Trình:</span>
              <input
                type="text"
                value={(selectedScene as any).processTitle || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, processTitle: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
            <div className="space-y-1.5">
              {(selectedScene as any).stages?.map((stg: any, sIdx: number) => (
                <div key={sIdx} className="p-2 border border-emerald-200 rounded-lg bg-white">
                  <span className="text-[9px] font-bold text-emerald-700 block">Pha {sIdx + 1}:</span>
                  <input
                    type="text"
                    value={stg.title}
                    onChange={(e) => {
                      const value = e.target.value;
                      updateSceneProperty((s: SceneData) => s.type === 'PROCESS_TIMELINE' ? {
                        ...s, stages: s.stages.map((stage, i) => i === sIdx ? { ...stage, title: value } : stage),
                      } : s);
                    }}
                    className="w-full p-1 border border-slate-100 rounded text-xs font-bold mb-1"
                  />
                  <input
                    type="text"
                    value={stg.description}
                    onChange={(e) => {
                      const value = e.target.value;
                      updateSceneProperty((s: SceneData) => s.type === 'PROCESS_TIMELINE' ? {
                        ...s, stages: s.stages.map((stage, i) => i === sIdx ? { ...stage, description: value } : stage),
                      } : s);
                    }}
                    className="w-full p-1 border border-slate-100 rounded text-[11px]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedScene.type === 'ILLUSTRATED_EXPLAINER' && (
          <IllustratedExplainerInspector
            scene={selectedScene}
            updateSceneProperty={updateSceneProperty}
          />
        )}

        {/* Sửa Hình Học nếu là GEOMETRY_SPACE */}
        {selectedScene.type === 'GEOMETRY_SPACE' && (
          <div className="p-3 bg-cyan-50/70 border border-cyan-200 rounded-xl space-y-2">
            <span className="font-bold text-cyan-950 block text-[11px]">
              Thông Số Hình Học & Định Lý:
            </span>
            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tên Định Lý:</span>
              <input
                type="text"
                value={(selectedScene as any).theoremName || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, theoremName: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <span className="text-[10px] text-slate-600 block">Cạnh a:</span>
                <input
                  type="number"
                  value={(selectedScene as any).dimensions?.a || 3}
                  onChange={(e) =>
                    updateSceneProperty((s) => ({
                      ...s,
                      dimensions: { ...(s as any).dimensions, a: Number(e.target.value) },
                    }))
                  }
                  className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-600 block">Cạnh b:</span>
                <input
                  type="number"
                  value={(selectedScene as any).dimensions?.b || 4}
                  onChange={(e) =>
                    updateSceneProperty((s) => ({
                      ...s,
                      dimensions: { ...(s as any).dimensions, b: Number(e.target.value) },
                    }))
                  }
                  className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-600 block">Cạnh huyền c:</span>
                <input
                  type="number"
                  value={(selectedScene as any).dimensions?.c || 5}
                  onChange={(e) =>
                    updateSceneProperty((s) => ({
                      ...s,
                      dimensions: { ...(s as any).dimensions, c: Number(e.target.value) },
                    }))
                  }
                  className="w-full p-1 border border-slate-200 rounded text-xs bg-white text-center font-bold"
                />
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Ý Nghĩa Định Lý:</span>
              <textarea
                rows={2}
                value={(selectedScene as any).explanation || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
              />
            </div>
          </div>
        )}

        {/* Sửa Subtitle nếu là TITLE_HERO */}
        {selectedScene.type === 'TITLE_HERO' && (
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
            <span className="font-bold text-blue-950 block text-[11px] uppercase">
              Thông Số Tiêu Đề Hero & Huy Hiệu:
            </span>
            <div>
              <label className="text-[10px] text-slate-600 font-bold block mb-0.5">Mô tả phụ (Subtitle):</label>
              <textarea
                rows={2}
                value={(selectedScene as any).subtitle || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, subtitle: e.target.value }))}
                className="w-full p-2 border border-slate-200 rounded-lg text-xs bg-white"
                placeholder="Câu tóm lược chủ đề hoặc câu hỏi gợi mở..."
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-600 font-bold block mb-0.5">Chữ Huy Hiệu (Badge):</label>
                <input
                  type="text"
                  value={(selectedScene as any).badgeText || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, badgeText: e.target.value }))}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
                  placeholder="STEMotion Studio"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-600 font-bold block mb-0.5">Cấp độ / Phân loại:</label>
                <input
                  type="text"
                  value={(selectedScene as any).gradeLevel || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, gradeLevel: e.target.value }))}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
                  placeholder="Cơ bản / Nâng cao / Đại chúng"
                />
              </div>
            </div>
          </div>
        )}

        {/* Sửa Dữ Liệu Biểu Đồ nếu là DATA_CHART */}
        {selectedScene.type === 'DATA_CHART' && (
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-950 block text-[11px] flex items-center gap-1">
                <BarChart2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Thông Số Trục & Dữ Liệu Cột:</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Nhãn Trục Y:</span>
                <input
                  type="text"
                  value={(selectedScene as any).yAxisLabel || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, yAxisLabel: e.target.value }))}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
                  placeholder="Ví dụ: Chu kỳ T (s)"
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Nhãn Trục X:</span>
                <input
                  type="text"
                  value={(selectedScene as any).xAxisLabel || ''}
                  onChange={(e) => updateSceneProperty((s) => ({ ...s, xAxisLabel: e.target.value }))}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
                  placeholder="Ví dụ: Chiều dài l (m)"
                />
              </div>
            </div>

            {/* Danh sách các cột DataPoints */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-700">Các Cột Biểu Đồ (Bars):</span>
                <button
                  type="button"
                  onClick={() => {
                    const value = Math.round((Math.random() * 4 + 1) * 100) / 100;
                    updateSceneProperty((s: SceneData) => {
                      if (s.type !== 'DATA_CHART') return s;
                      const currentPoints = s.dataPoints || [];
                      const nextNum = currentPoints.length + 1;
                      return {
                        ...s,
                        dataPoints: [
                          ...currentPoints,
                          {
                            label: `Mẫu ${nextNum}`,
                            value,
                            color: 'linear-gradient(to top, #059669, #34d399)',
                          },
                        ],
                      };
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm Cột</span>
                </button>
              </div>

              {((selectedScene as any).dataPoints || []).map((pt: any, pIdx: number) => (
                <div key={pIdx} className="p-2 border border-emerald-200 rounded-lg bg-white space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-mono font-bold text-emerald-700 shrink-0">#{pIdx + 1}</span>
                    <input
                      type="text"
                      value={pt.label}
                      onChange={(e) => {
                        updateChartPoint(pIdx, { label: e.target.value });
                      }}
                      className="flex-1 p-1 border border-slate-200 rounded text-[11px] font-medium"
                      placeholder="Nhãn (ví dụ l = 0.25m)"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={pt.value}
                      onChange={(e) => {
                        updateChartPoint(pIdx, { value: Number(e.target.value) });
                      }}
                      className="w-16 p-1 border border-slate-200 rounded text-[11px] font-bold text-center text-emerald-700"
                      placeholder="Giá trị"
                    />
                    {((selectedScene as any).dataPoints || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateSceneProperty((s: SceneData) => s.type === 'DATA_CHART' && s.dataPoints?.length > 1 ? {
                            ...s, dataPoints: s.dataPoints.filter((_, index) => index !== pIdx),
                          } : s);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        title="Xóa cột này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sửa Chi Tiết Từng Khung Con nếu là ALGORITHM_WALKTHROUGH */}
        {selectedScene.type === 'ALGORITHM_WALKTHROUGH' && (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
            <span className="font-bold text-amber-950 block text-[11px] flex items-center gap-1">
              <Code2 className="w-3.5 h-3.5 text-amber-600" />
              <span>Tùy Chỉnh Từng Khung Con (Sub-Components):</span>
            </span>

            {/* Bố cục chia tỷ lệ cột */}
            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-1">Tỷ Lệ Chia Khung (Code vs Bộ Nhớ):</span>
              <div className="grid grid-cols-3 gap-1 text-[10px]">
                {[
                  { label: '50 - 50', split: 'equal' },
                  { label: 'Code 60%', split: 'code-heavy' },
                  { label: 'Bộ Nhớ 60%', split: 'memory-heavy' },
                ].map((item) => (
                  <button
                    key={item.split}
                    type="button"
                    onClick={() =>
                      updateSceneProperty((s) => ({
                        ...s,
                        layoutSplit: item.split as any,
                      }))
                    }
                    className={`py-1 rounded font-bold transition-all text-center ${
                      ((selectedScene as any).layoutSplit || 'equal') === item.split
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Khung 1: Khung Mã Nguồn Code */}
            <div className="p-2.5 bg-white border border-amber-200 rounded-lg space-y-1.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-amber-800 uppercase">Khung Trái: Mã Nguồn (Code Box)</span>
                <span className="text-[9px] font-mono text-slate-400 uppercase">{(selectedScene as any).language || 'python'}</span>
              </div>
              <textarea
                rows={5}
                value={(selectedScene as any).codeSnippet || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, codeSnippet: e.target.value }))}
                className="w-full p-2 border border-slate-200 rounded text-[11px] font-mono bg-slate-950 text-emerald-300 leading-relaxed"
                placeholder="Nhập code từng dòng..."
              />
            </div>

            {/* Khung 2: Khung Bộ Nhớ & Giải Thích */}
            <div className="p-2.5 bg-white border border-amber-200 rounded-lg space-y-2 shadow-2xs">
              <span className="text-[10px] font-bold text-amber-800 uppercase block">Khung Phải: Trạng Thái Bộ Nhớ & Lời Bình</span>
              <div>
                <span className="text-[9px] text-slate-500 font-bold block mb-0.5">Biến Nhớ (Variables Snapshot):</span>
                <input
                  type="text"
                  value={(selectedScene as any).steps?.[0]?.variableState || ''}
                  onChange={(e) => {
                    updateFirstAlgorithmStep({ variableState: e.target.value });
                  }}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs font-mono bg-slate-900 text-emerald-400"
                  placeholder="{ i: 0, arr: [2, 5, 8] }"
                />
              </div>

              <div>
                <span className="text-[9px] text-slate-500 font-bold block mb-0.5">Giải Thích Thao Tác Bước:</span>
                <textarea
                  rows={2}
                  value={(selectedScene as any).steps?.[0]?.note || ''}
                  onChange={(e) => {
                    updateFirstAlgorithmStep({ note: e.target.value });
                  }}
                  className="w-full p-1.5 border border-slate-200 rounded text-xs leading-relaxed"
                  placeholder="Mô tả thuật toán đang thực thi..."
                />
              </div>
            </div>
          </div>
        )}

        {/* Sửa Câu Hỏi & Đáp Án nếu là STEM_QUIZ */}
        {selectedScene.type === 'STEM_QUIZ' && (
          <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-3">
            <span className="font-bold text-rose-950 block text-[11px] flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>Thông Số Câu Hỏi & 4 Lựa Chọn (Quiz):</span>
            </span>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Câu Hỏi Nhận Thức:</span>
              <textarea
                rows={3}
                value={(selectedScene as any).question || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, question: e.target.value }))}
                className="w-full p-2 border border-slate-200 rounded text-xs bg-white font-medium leading-relaxed"
                placeholder="Nhập nội dung câu hỏi kiểm tra..."
              />
            </div>

            {/* 4 Options với Radio chọn đáp án đúng */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-slate-600 font-bold block">Các phương án (chọn đáp án đúng):</span>
              {quizOptions(selectedScene.options).map((option, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isCorrect = (selectedScene as any).correctIndex === idx;

                return (
                  <div
                    key={idx}
                    className={`p-1.5 rounded-lg border flex items-center gap-2 bg-white transition-all ${
                      isCorrect ? 'border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/40' : 'border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateSceneProperty((s: SceneData) => s.type === 'STEM_QUIZ' && idx < quizOptions(s.options).length ? { ...s, correctIndex: idx } : s)}
                      className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-xs shrink-0 transition-colors ${
                        isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                      title={isCorrect ? 'Đáp án chính xác' : 'Bấm để chọn làm đáp án đúng'}
                    >
                      {letter}
                    </button>
                    <input
                      type="text"
                      value={option}
                      onChange={(e) => {
                        const value = e.target.value;
                        updateSceneProperty((s: SceneData) => s.type === 'STEM_QUIZ' ? {
                          ...s, options: quizOptions(s.options).map((text, i) => i === idx ? value : text),
                        } : s);
                      }}
                      className="flex-1 p-1 border border-slate-100 rounded text-xs"
                      placeholder={`Nội dung phương án ${letter}...`}
                    />
                    {isCorrect && (
                      <span className="text-[9px] font-bold text-emerald-600 font-mono shrink-0">ĐÚNG ✓</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Lời Giải Thích Chi Tiết:</span>
              <textarea
                rows={2}
                value={(selectedScene as any).explanation || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, explanation: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white leading-relaxed"
                placeholder="Giải thích vì sao đáp án đó là đúng..."
              />
            </div>
          </div>
        )}

        {/* Sửa Sơ Đồ & Nhãn nếu là DIAGRAM_EXPLAINER */}
        {selectedScene.type === 'DIAGRAM_EXPLAINER' && (
          <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl space-y-2.5">
            <span className="font-bold text-purple-950 block text-[11px] flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-purple-600" />
              <span>Thông Số Sơ Đồ & Các Nhãn Chú Thích:</span>
            </span>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tiêu Đề Sơ Đồ:</span>
              <input
                type="text"
                value={(selectedScene as any).diagramTitle || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, diagramTitle: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
                placeholder="Ví dụ: Cơ chế dao động con lắc đơn"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-700">Các Nhãn Chú Thích (Labels):</span>
                <button
                  type="button"
                  onClick={() => {
                    updateSceneProperty((s: SceneData) => {
                      if (s.type !== 'DIAGRAM_EXPLAINER') return s;
                      const currentLabels = s.labels || [];
                      const nextNum = currentLabels.length + 1;
                      return {
                        ...s,
                        labels: [
                          ...currentLabels,
                          { name: `Bộ phận ${nextNum}`, description: 'Mô tả nguyên lý hoạt động của bộ phận mới', xPercent: 50, yPercent: 50 },
                        ],
                      };
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm Nhãn</span>
                </button>
              </div>

              {((selectedScene as any).labels || []).map((lbl: any, lIdx: number) => (
                <div key={lIdx} className="p-2 border border-purple-200 rounded-lg bg-white space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-mono font-bold text-purple-700 shrink-0">0{lIdx + 1}</span>
                    <input
                      type="text"
                      value={lbl.name}
                      onChange={(e) => {
                        updateDiagramLabel(lIdx, { name: e.target.value });
                      }}
                      className="flex-1 p-1 border border-slate-200 rounded text-xs font-bold text-slate-800"
                      placeholder="Tên bộ phận"
                    />
                    {((selectedScene as any).labels || []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateSceneProperty((s: SceneData) => s.type === 'DIAGRAM_EXPLAINER' && s.labels?.length > 1 ? {
                            ...s, labels: s.labels.filter((_, index) => index !== lIdx),
                          } : s);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        title="Xóa nhãn này"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={lbl.description}
                    onChange={(e) => {
                      updateDiagramLabel(lIdx, { description: e.target.value });
                    }}
                    className="w-full p-1 border border-slate-200 rounded text-[11px] text-slate-600"
                    placeholder="Mô tả chức năng..."
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sửa Tổng Kết & Bài Tiếp Theo nếu là OUTRO */}
        {selectedScene.type === 'OUTRO' && (
          <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
            <span className="font-bold text-indigo-950 block text-[11px] flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-indigo-600" />
              <span>Thông Số Thẻ Tổng Kết & Bài Học Kế Tiếp (Outro):</span>
            </span>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Bài Học Tiếp Theo (Next Lesson):</span>
              <input
                type="text"
                value={(selectedScene as any).nextLessonSuggestion || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, nextLessonSuggestion: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white font-medium"
                placeholder="Tên bài học tiếp theo..."
              />
            </div>

            <div>
              <span className="text-[10px] text-slate-600 font-bold block mb-0.5">Tác Giả / Nhóm Sản Xuất:</span>
              <input
                type="text"
                value={(selectedScene as any).instructorName || ''}
                onChange={(e) => updateSceneProperty((s) => ({ ...s, instructorName: e.target.value }))}
                className="w-full p-1.5 border border-slate-200 rounded text-xs bg-white"
                placeholder="STEMotion Studio"
              />
            </div>

            {/* Danh sách các ý tóm tắt */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-700">Điểm Cốt Lõi Cần Nhớ:</span>
                <button
                  type="button"
                  onClick={() => {
                    updateSceneProperty((s: SceneData) => {
                      if (s.type !== 'OUTRO') return s;
                      const currentPoints = s.summaryPoints || [];
                      return {
                        ...s,
                        summaryPoints: [...currentPoints, 'Điểm cốt lõi mới cần ghi nhớ'],
                      };
                    });
                  }}
                  className="px-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm Ý</span>
                </button>
              </div>

              {((selectedScene as any).summaryPoints || []).map((pt: string, ptIdx: number) => (
                <div key={ptIdx} className="flex items-center gap-1.5 p-1 bg-white border border-indigo-200 rounded-lg">
                  <span className="text-indigo-600 font-bold font-mono text-xs pl-1">✓</span>
                  <input
                    type="text"
                    value={pt}
                    onChange={(e) => {
                      const value = e.target.value;
                      updateSceneProperty((s: SceneData) => s.type === 'OUTRO' ? {
                        ...s, summaryPoints: s.summaryPoints.map((point, i) => i === ptIdx ? value : point),
                      } : s);
                    }}
                    className="flex-1 p-1 border-0 text-xs font-medium text-slate-800 outline-hidden"
                  />
                  {((selectedScene as any).summaryPoints || []).length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateSceneProperty((s: SceneData) => s.type === 'OUTRO' && s.summaryPoints?.length > 1 ? {
                          ...s, summaryPoints: s.summaryPoints.filter((_, index) => index !== ptIdx),
                        } : s);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
          Chưa hỗ trợ chọn giọng đọc riêng cho từng cảnh. Thay đổi nội dung lời dẫn được lưu tự động.
        </div>
      </fieldset>

      <p className="pt-3 text-xs text-slate-500">Theo dõi trạng thái lưu ở phía trên trước khi gửi duyệt hoặc kết xuất MP4.</p>
    </aside>
  );
};
