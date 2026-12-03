import React, { useMemo } from 'react';
import { Player } from '@remotion/player';
import { AlertTriangle, Eye, Info } from 'lucide-react';
import {
  buildSceneFromTemplate,
  buildTemplateSlotsJson,
  isSupportedSceneType,
  parseTemplateSlots,
  resolveTemplateFromDto,
} from '../../../lib/templateCatalog';
import { renderSceneComponent, SceneErrorBoundary } from '../../../remotion/compositions/FullSTEMVideo';
import { SceneSeedContext, VideoSeedContext } from '../../../remotion/flat/variation';
import type { SceneData } from '../../../types/stem';

const AdminPreviewScene: React.FC<{ scene: SceneData; themeKey: string }> = ({ scene, themeKey }) => (
  <VideoSeedContext.Provider value={themeKey}>
    <SceneErrorBoundary key={scene.id} scene={scene}>
      <SceneSeedContext.Provider value={scene.id}>
        {renderSceneComponent(scene)}
      </SceneSeedContext.Provider>
    </SceneErrorBoundary>
  </VideoSeedContext.Provider>
);

export interface TemplateConfigEditorProps {
  name: string;
  category: string;
  sceneType: string;
  defaultVisualTheme?: string | null;
  propsSchema: string;
  slots?: string | null;
  onChangeSlots: (nextSlotsJson: string) => void;
  validationErrors: string[];
  /** Optional override for test environments where @remotion/player canvas is not needed. */
  hidePlayer?: boolean;
}

export const TemplateConfigEditor: React.FC<TemplateConfigEditorProps> = ({
  name,
  category,
  sceneType,
  defaultVisualTheme,
  propsSchema,
  slots,
  onChangeSlots,
  validationErrors,
  hidePlayer = false,
}) => {
  const parsed = useMemo(() => parseTemplateSlots(slots), [slots]);
  const dp = parsed.defaultProps;

  const updateDefaultProp = (key: string, value: unknown) => {
    const nextProps = { ...dp, [key]: value };
    onChangeSlots(buildTemplateSlotsJson(nextProps, parsed.description));
  };

  const updateDescription = (description: string) => {
    onChangeSlots(buildTemplateSlotsJson(dp, description));
  };

  const durationSeconds =
    typeof dp.durationInFrames === 'number' && Number.isFinite(dp.durationInFrames)
      ? Math.max(1, Math.round(dp.durationInFrames / 30))
      : '';

  const previewScene = useMemo<SceneData | null>(() => {
    if (!isSupportedSceneType(sceneType)) return null;
    const resolved = resolveTemplateFromDto({
      id: 'admin-preview',
      name: name.trim() || `Mẫu ${sceneType}`,
      category: category || 'Physics',
      previewUrl: sceneType,
      propsSchema,
      slots: slots ?? undefined,
      isActive: true,
      defaultVisualTheme: defaultVisualTheme || null,
    });
    if (!resolved) return null;
    return buildSceneFromTemplate(
      { id: 'preview-script', title: resolved.name, subject: 'Physics', gradeLevel: 'Lớp 8', scriptStatus: 'DRAFT', scenes: [] },
      resolved
    );
  }, [name, category, sceneType, propsSchema, slots, defaultVisualTheme]);

  const themeKey =
    defaultVisualTheme && defaultVisualTheme !== 'default' ? `::${defaultVisualTheme}` : '';
  const previewInputProps = useMemo(
    () => (previewScene ? { scene: previewScene, themeKey } : null),
    [previewScene, themeKey]
  );

  return (
    <div className="space-y-3">
      {/* Distinction: variant of existing component vs brand-new visual component */}
      <div className="p-2.5 rounded-lg bg-sky-50/80 border border-sky-200 text-[11px] text-sky-900 flex items-start gap-2">
        <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <b>Biến thể cấu hình trên component có sẵn:</b> Bạn có thể tạo nhiều mẫu khác nhau cùng dùng một component Remotion (ví dụ hai mẫu <b>DATA_CHART</b>: một mẫu biểu đồ cột, một mẫu biểu đồ đường). Nếu cần thêm kiểu đồ họa hoặc hiệu ứng chuyển động mới hoàn toàn chưa có trong danh sách, cần lập trình viên triển khai component Remotion mới.
        </p>
      </div>

      {/* Structured Default Props Editor (stored in slots.defaultProps — separate from propsSchema) */}
      <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-800 text-[11px]">
            Cấu hình mặc định của mẫu (Default Props — lưu riêng trong slots)
          </span>
          <span className="text-[10px] text-slate-400">
            Áp dụng khi Writer/Producer chọn mẫu này cho cảnh mới
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Mô tả ngắn hiển thị trong Kho mẫu
            </label>
            <input
              type="text"
              aria-label="Mô tả ngắn của mẫu"
              value={parsed.description || ''}
              onChange={(e) => updateDescription(e.target.value)}
              placeholder="VD: Biểu đồ đường đo U-I trong thí nghiệm Vật lí"
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
              Thời lượng mặc định (giây, để trống dùng chuẩn)
            </label>
            <input
              type="number"
              min={1}
              max={120}
              aria-label="Thời lượng mặc định (giây)"
              value={durationSeconds}
              onChange={(e) => {
                const raw = e.target.value;
                updateDefaultProp('durationInFrames', raw === '' ? undefined : Number(raw) * 30);
              }}
              placeholder="VD: 6"
              className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
            />
          </div>

          {/* SceneType-specific structured controls */}
          {sceneType === 'DATA_CHART' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Kiểu biểu đồ mặc định (chartType)
                </label>
                <select
                  aria-label="Kiểu biểu đồ mặc định"
                  value={String(dp.chartType || 'bar')}
                  onChange={(e) => updateDefaultProp('chartType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="bar">Biểu đồ cột (bar)</option>
                  <option value="line">Biểu đồ đường (line)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Nhãn trục hoành (xAxisLabel)
                </label>
                <input
                  type="text"
                  aria-label="Nhãn trục hoành mặc định"
                  value={String(dp.xAxisLabel || '')}
                  onChange={(e) => updateDefaultProp('xAxisLabel', e.target.value)}
                  placeholder="VD: Thời gian t (s)"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Nhãn trục tung (yAxisLabel)
                </label>
                <input
                  type="text"
                  aria-label="Nhãn trục tung mặc định"
                  value={String(dp.yAxisLabel || '')}
                  onChange={(e) => updateDefaultProp('yAxisLabel', e.target.value)}
                  placeholder="VD: Vận tốc v (m/s)"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'DIAGRAM_EXPLAINER' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Loại mô hình SVG mặc định (svgType)
                </label>
                <select
                  aria-label="Loại mô hình SVG mặc định"
                  value={String(dp.svgType || 'circuit')}
                  onChange={(e) => updateDefaultProp('svgType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="circuit">Mạch điện kín (circuit)</option>
                  <option value="pendulum">Con lắc đơn (pendulum)</option>
                  <option value="atom">Mô hình nguyên tử (atom)</option>
                  <option value="cell">Mô hình tế bào (cell)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Tiêu đề sơ đồ mặc định
                </label>
                <input
                  type="text"
                  aria-label="Tiêu đề sơ đồ mặc định"
                  value={String(dp.diagramTitle || '')}
                  onChange={(e) => updateDefaultProp('diagramTitle', e.target.value)}
                  placeholder="VD: Mạch điện kín cơ bản"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'GEOMETRY_SPACE' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Hình học mặc định (shapeType)
                </label>
                <select
                  aria-label="Hình học mặc định"
                  value={String(dp.shapeType || 'pythagoras_triangle')}
                  onChange={(e) => updateDefaultProp('shapeType', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="pythagoras_triangle">Tam giác vuông Pytago</option>
                  <option value="coordinate_plane">Hệ trục tọa độ Oxy</option>
                  <option value="prism_3d">Hình lăng trụ 3D</option>
                  <option value="circle_theorem">Định lý đường tròn</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Công thức LaTeX mặc định
                </label>
                <input
                  type="text"
                  aria-label="Công thức hình học mặc định"
                  value={String(dp.formulaLatex || '')}
                  onChange={(e) => updateDefaultProp('formulaLatex', e.target.value)}
                  placeholder="a^2 + b^2 = c^2"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
            </>
          )}

          {sceneType === 'MATH_FORMULA' && (
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Công thức KaTeX mặc định (latex)
              </label>
              <input
                type="text"
                aria-label="Công thức KaTeX mặc định"
                value={String(dp.latex || '')}
                onChange={(e) => updateDefaultProp('latex', e.target.value)}
                placeholder="VD: I = \\frac{U}{R}"
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
              />
            </div>
          )}

          {sceneType === 'CHEMICAL_REACTION' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Phương trình hóa học mặc định
                </label>
                <input
                  type="text"
                  aria-label="Phương trình hóa học mặc định"
                  value={String(dp.equation || '')}
                  onChange={(e) => updateDefaultProp('equation', e.target.value)}
                  placeholder="Fe + 2HCl -> FeCl2 + H2"
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                  Màu dung dịch (flaskColor)
                </label>
                <input
                  type="color"
                  aria-label="Màu dung dịch mặc định"
                  value={String(dp.flaskColor || '#0ea5e9')}
                  onChange={(e) => updateDefaultProp('flaskColor', e.target.value)}
                  className="w-full h-8 border border-slate-300 rounded-lg px-1 bg-white cursor-pointer"
                />
              </div>
            </>
          )}

          {sceneType === 'ALGORITHM_WALKTHROUGH' && (
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                Ngôn ngữ lập trình mặc định
              </label>
              <select
                aria-label="Ngôn ngữ lập trình mặc định"
                value={String(dp.language || 'python')}
                onChange={(e) => updateDefaultProp('language', e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="cpp">C++</option>
              </select>
            </div>
          )}

          {sceneType === 'ILLUSTRATED_EXPLAINER' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Bố cục mặc định</label>
                <select
                  aria-label="Bố cục minh họa mặc định"
                  value={String(dp.layout || 'focus')}
                  onChange={(e) => updateDefaultProp('layout', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="focus">Tập trung (focus)</option>
                  <option value="orbit">Quỹ đạo (orbit)</option>
                  <option value="flow">Luồng tiến trình (flow)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Không gian nền</label>
                <select
                  aria-label="Không gian nền mặc định"
                  value={String(dp.ambience || 'space')}
                  onChange={(e) => updateDefaultProp('ambience', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="space">Không gian (space)</option>
                  <option value="lab">Phòng thí nghiệm (lab)</option>
                  <option value="chalkboard">Bảng phấn (chalkboard)</option>
                </select>
              </div>
            </>
          )}

          {sceneType === 'COMPOSED' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Khung bố cục (frame)</label>
                <select
                  aria-label="Khung bố cục mặc định"
                  value={String(dp.frame || 'split')}
                  onChange={(e) => updateDefaultProp('frame', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="split">Chia đôi (split)</option>
                  <option value="card">Thẻ trung tâm (card)</option>
                  <option value="full">Toàn khung (full)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Không gian nền</label>
                <select
                  aria-label="Không gian nền cảnh tự do"
                  value={String(dp.ambience || 'space')}
                  onChange={(e) => updateDefaultProp('ambience', e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="space">Không gian (space)</option>
                  <option value="lab">Phòng thí nghiệm (lab)</option>
                  <option value="chalkboard">Bảng phấn (chalkboard)</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>Cấu hình chưa hợp lệ — vui lòng sửa trước khi lưu:</span>
          </div>
          <ul className="list-disc pl-5 text-[11px] space-y-0.5">
            {validationErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Live Remotion Preview using the exact FullSTEMVideo renderer */}
      {!hidePlayer && previewScene && previewInputProps && (
        <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[10px] text-slate-300">
            <span className="font-bold flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-indigo-400" />
              <span>Xem trước trực tiếp bằng component Remotion ({previewScene.type})</span>
            </span>
            <span className="font-mono text-slate-400">
              {Math.round((previewScene.durationInFrames || 150) / 30)}s · 1080p
            </span>
          </div>
          <div className="aspect-video w-full max-h-[240px] bg-slate-950 flex items-center justify-center">
            <Player
              component={AdminPreviewScene}
              inputProps={previewInputProps}
              durationInFrames={Math.max(30, previewScene.durationInFrames || 150)}
              fps={30}
              compositionWidth={1920}
              compositionHeight={1080}
              initialFrame={Math.min(45, Math.max(0, (previewScene.durationInFrames || 150) - 1))}
              controls
              style={{ width: '100%', height: '100%' }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
