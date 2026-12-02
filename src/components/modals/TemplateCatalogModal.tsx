import { useDialog } from '../../hooks/useDialog';
import React, { useEffect, useMemo, useState } from 'react';
import { Library, X, Plus, Loader2, Sparkles } from 'lucide-react';
import { SceneData } from '../../types/stem';
import { STEM_TEMPLATES_CATALOG } from '../../constants/templatesCatalog';
import { adminService, type AdminTemplateDto } from '../../services/adminService';

const VALID_SCENE_TYPES = new Set<string>(STEM_TEMPLATES_CATALOG.map((t) => t.type));

interface CatalogCardItem {
  key: string;
  type: SceneData['type'];
  title: string;
  description: string;
  category: string;
  subject: string;
  badge: string;
  bgBadge: string;
  duration: string;
  isCustom?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  Math: 'Toán Học',
  Physics: 'Vật Lý',
  Chemistry: 'Hóa Học',
  Biology: 'Sinh Học',
  ComputerScience: 'Tin Học',
  ALL: 'Đa môn STEM',
};

function mapAdminTemplateToCard(dto: AdminTemplateDto): CatalogCardItem | null {
  const rawType = (dto.previewUrl || '').trim();
  if (!rawType || !VALID_SCENE_TYPES.has(rawType)) return null;
  const fallback = STEM_TEMPLATES_CATALOG.find((t) => t.type === rawType);
  return {
    key: `custom-${dto.id}`,
    type: rawType as SceneData['type'],
    title: dto.name,
    description: fallback?.description || `Mẫu phân cảnh ${rawType} do Admin cấu hình cho tổ chức.`,
    category: dto.category || fallback?.category || 'ALL',
    subject: CATEGORY_LABELS[dto.category] || dto.category || fallback?.subject || 'STEM',
    badge: `Mẫu Admin · ${rawType}`,
    bgBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    duration: fallback?.duration || '15s',
    isCustom: true,
  };
}

interface TemplateCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (type: SceneData['type'], title: string) => void;
}

export const TemplateCatalogModal: React.FC<TemplateCatalogModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
}) => {
  const [templateCatalogFilter, setTemplateCatalogFilter] = useState<
    'ALL' | 'Math' | 'Physics' | 'Chemistry' | 'Biology' | 'ComputerScience'
  >('ALL');
  const [customTemplates, setCustomTemplates] = useState<CatalogCardItem[]>([]);
  const [loadingCustom, setLoadingCustom] = useState(false);

  const dialog = useDialog(isOpen, 'Kho mẫu phân cảnh', onClose, false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoadingCustom(true);
    adminService
      .getAdminTemplates(true)
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        const mapped = rows
          .filter((r) => r.isActive !== false)
          .map(mapAdminTemplateToCard)
          .filter((item): item is CatalogCardItem => item !== null);
        setCustomTemplates(mapped);
      })
      .catch(() => {
        if (active) setCustomTemplates([]);
      })
      .finally(() => {
        if (active) setLoadingCustom(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const allTemplates = useMemo<CatalogCardItem[]>(() => {
    const builtIn: CatalogCardItem[] = STEM_TEMPLATES_CATALOG.map((t) => ({
      key: `builtin-${t.type}`,
      type: t.type,
      title: t.title,
      description: t.description,
      category: t.category,
      subject: t.subject,
      badge: t.badge,
      bgBadge: t.bgBadge,
      duration: t.duration,
      isCustom: false,
    }));
    return [...customTemplates, ...builtIn];
  }, [customTemplates]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
      <div ref={dialog} className="bg-white rounded-2xl max-w-4xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-slate-100 pb-3 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <Library className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                <span>Kho Template Phân Cảnh STEMotion 4.0</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-mono font-bold">
                  {allTemplates.length} Mẫu Phân Cảnh STEM
                </span>
                {customTemplates.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    <Sparkles className="w-3 h-3" /> +{customTemplates.length} mẫu tổ chức
                  </span>
                )}
                {loadingCustom && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                    <Loader2 className="w-3 h-3 animate-spin" /> Đang đồng bộ kho mẫu…
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500">
                Kho mẫu hoạt họa video Remotion trực quan hóa kiến thức chuyên sâu cho 5 môn học STEM
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 border-b border-slate-100">
          {[
            { id: 'ALL', label: `Tất Cả (${allTemplates.length})` },
            { id: 'Math', label: 'Toán Học' },
            { id: 'Physics', label: 'Vật Lý' },
            { id: 'Chemistry', label: 'Hóa Học' },
            { id: 'Biology', label: 'Sinh Học' },
            { id: 'ComputerScience', label: 'Tin Học' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTemplateCatalogFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all whitespace-nowrap ${
                templateCatalogFilter === tab.id
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Template Grid List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {allTemplates
            .filter(
              (tpl) =>
                templateCatalogFilter === 'ALL' ||
                tpl.category === templateCatalogFilter ||
                tpl.category === 'ALL'
            )
            .map((tpl) => (
              <div
                key={tpl.key}
                className="border border-slate-200 rounded-xl p-3.5 hover:border-brand-500 hover:shadow-md transition-all flex flex-col justify-between group bg-white"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${tpl.bgBadge}`}>
                      {tpl.badge}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">{tpl.duration}</span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-xs group-hover:text-brand-600 transition-colors">
                    {tpl.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-slate-400 font-semibold">{tpl.subject}</span>
                  <button
                    onClick={() => {
                      onSelectTemplate(tpl.type, tpl.title);
                      onClose();
                    }}
                    className="px-3 py-1 bg-brand-50 group-hover:bg-brand-600 group-hover:text-white text-brand-700 font-bold rounded-lg transition-all text-xs flex items-center gap-1 shadow-2xs"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Chèn Vào Video</span>
                  </button>
                </div>
              </div>
            ))}
        </div>

        {/* Footer */}
        <div className="flex justify-between items-center pt-3 border-t border-slate-100 text-[11px] text-slate-500 shrink-0 font-mono">
          <span>Được tối ưu cho video giải thích STEM trực quan ngắn</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-lg"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
