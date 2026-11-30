import React, { lazy, Suspense, useMemo, useRef, useState } from 'react';
import { Box, Search, Star, X } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import { ASSET_GROUP_LABELS, BUILT_IN_ASSETS, assetInsertError, searchAssets, sceneAssetUsage, type BuiltInAsset } from '../../remotion/assets/catalog';
import { resolveStemIcon } from '../../remotion/flat/stemIcons';
import type { SceneData } from '../../types/stem';

const AssetPreview = lazy(() => import('../assets/AssetPreview').then(module => ({ default: module.AssetPreview })));
const FAVORITES_KEY = 'stemotion.asset-favorites.v1';
const KINDS = { icon: 'Icon STEM', block: 'Khối Lego', director: 'Hoạt họa Director' };
function readFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(saved) ? [...new Set(saved.filter((id): id is string => typeof id === 'string' && BUILT_IN_ASSETS.some(asset => asset.id === id)))] : [];
  } catch { return []; }
}

class PreviewBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p role="alert">Không tải được preview. Đóng và mở lại kho để thử lại.</p> : this.props.children; }
}

export const AssetCatalogModal: React.FC<{
  scene: SceneData; onClose: () => void; onInsert: (asset: BuiltInAsset) => void;
}> = ({ scene, onClose, onInsert }) => {
  const dialog = useDialog(true, 'Kho asset dựng clip', onClose);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [group, setGroup] = useState('all');
  const [favorites, setFavorites] = useState(readFavorites);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [insertError, setInsertError] = useState('');
  const inserting = useRef(false);
  const results = useMemo(() => searchAssets(query, kind, group).filter(asset => !favoritesOnly || favorites.includes(asset.id)), [query, kind, group, favorites, favoritesOnly]);
  const usage = useMemo(() => sceneAssetUsage(scene), [scene]);
  const selected = results.find(asset => asset.id === selectedId) || results[0];
  const blocked = selected ? assetInsertError(scene, selected) : null;
  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); setStorageError(''); }
    catch { setStorageError('Trình duyệt không lưu được yêu thích; lựa chọn chỉ được giữ trong lần mở kho này.'); }
  };
  const insert = () => {
    if (!selected || blocked || inserting.current) return;
    inserting.current = true;
    try { onInsert(selected); onClose(); }
    catch (error) { setInsertError(error instanceof Error ? error.message : 'Chưa thêm được asset.'); inserting.current = false; }
  };

  return <div className="fixed inset-0 z-[60] bg-slate-900/60 p-3 sm:p-6 flex items-center justify-center">
    <div ref={dialog} className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col text-sm overflow-hidden">
      <header className="flex items-start justify-between gap-3 p-4 border-b">
        <div><h2 className="font-bold text-lg">Kho asset dựng clip</h2><p className="text-xs text-slate-500">Chọn asset có sẵn, xem trước và thêm vào cảnh đang chỉnh. Yêu thích được lưu trên thiết bị này.</p></div>
        <button type="button" onClick={onClose} aria-label="Đóng kho asset" className="p-2 rounded hover:bg-slate-100"><X size={20} /></button>
      </header>
      <div className="p-4 border-b flex flex-wrap gap-3 items-end">
        <label className="flex-1 min-w-[160px] text-xs font-semibold">Tìm asset
          <span className="mt-1 flex items-center gap-2 border rounded-lg px-2"><Search size={16} /><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Ví dụ: nguyen tu, nam cham, molecule…" className="w-full min-w-0 py-2 outline-none" /></span>
        </label>
        <label className="text-xs font-semibold">Loại<select value={kind} onChange={event => setKind(event.target.value)} className="block border rounded-lg p-2 mt-1"><option value="all">Tất cả loại</option>{Object.entries(KINDS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="text-xs font-semibold">Nhóm<select value={group} onChange={event => setGroup(event.target.value)} className="block border rounded-lg p-2 mt-1"><option value="all">Tất cả nhóm</option>{Object.entries(ASSET_GROUP_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="flex gap-2 items-center py-2 text-xs"><input type="checkbox" checked={favoritesOnly} onChange={event => setFavoritesOnly(event.target.checked)} />Chỉ yêu thích</label>
      </div>
      <div className="overflow-y-auto min-h-0 p-4">
        {storageError && <p role="alert" className="bg-amber-50 p-2 mb-3 text-amber-900">{storageError}</p>}
        <p role="status" className="text-xs text-slate-600 mb-3">{results.length} / {BUILT_IN_ASSETS.length} asset · Đang chỉnh: {scene.title}</p>
        {results.length === 0 ? <div className="p-8 text-center space-y-3"><p>Không có asset phù hợp với bộ lọc.</p><button type="button" className="underline" onClick={() => { setQuery(''); setKind('all'); setGroup('all'); setFavoritesOnly(false); }}>Xóa bộ lọc</button></div> : <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 content-start">
            {results.map(asset => {
              const Icon = asset.kind === 'icon' ? resolveStemIcon(asset.iconName).Icon : Box;
              return <div key={asset.id} className={`rounded-xl border p-2 ${selected?.id === asset.id ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200'}`}>
                <button type="button" aria-pressed={selected?.id === asset.id} aria-label={`Xem ${asset.name} (${KINDS[asset.kind]})`} onClick={() => { setSelectedId(asset.id); setInsertError(''); }} className="w-full text-left space-y-2 p-1">
                  <Icon size={32} /><span className="block font-semibold text-xs">{asset.name}</span><span className="block text-[11px] text-slate-500">{KINDS[asset.kind]}</span>
                  {!!usage[asset.id] && <span className="block text-[11px] text-emerald-700">Trong cảnh: {usage[asset.id]}</span>}
                </button>
                <button type="button" aria-label={`${favorites.includes(asset.id) ? 'Bỏ yêu thích' : 'Yêu thích'} ${asset.name} (${KINDS[asset.kind]})`} aria-pressed={favorites.includes(asset.id)} onClick={() => toggleFavorite(asset.id)} className="p-1 text-amber-600"><Star size={16} fill={favorites.includes(asset.id) ? 'currentColor' : 'none'} /></button>
              </div>;
            })}
          </div>
          {selected && <aside className="space-y-3 md:sticky md:top-0 self-start border rounded-xl p-3">
            <h3 className="font-bold">{selected.name}</h3>
            <PreviewBoundary key={selected.id}><Suspense fallback={<p role="status">Đang tải preview…</p>}><AssetPreview asset={selected} /></Suspense></PreviewBoundary>
            <p className="text-xs text-slate-600">Preview mẫu; màu, kích thước và bố cục có thể khác trong cảnh.</p>
            <p>{selected.description}</p><dl className="text-xs space-y-1"><div><dt className="inline font-semibold">Nhóm: </dt><dd className="inline">{ASSET_GROUP_LABELS[selected.group]}</dd></div><div><dt className="inline font-semibold">Nguồn: </dt><dd className="inline">{selected.source}</dd></div><div><dt className="inline font-semibold">Mã: </dt><dd className="inline break-all">{selected.id}</dd></div></dl>
            {blocked && <p className="text-amber-900 bg-amber-50 p-2 text-xs">{blocked}</p>}
            {insertError && <p role="alert" className="text-rose-700">{insertError}</p>}
            <button type="button" disabled={Boolean(blocked)} onClick={insert} className="w-full bg-indigo-600 disabled:bg-slate-300 text-white font-semibold rounded-lg p-2">Thêm vào cảnh</button>
          </aside>}
        </div>}
      </div>
    </div>
  </div>;
};
