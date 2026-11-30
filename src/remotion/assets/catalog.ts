import { STEM_ICONS, type StemIconGroup } from '../flat/stemIcons';
import registry from '../director/registry.json';
import type { AssetId } from '../director/plan';
import { LEGO_PRESETS, type LegoPresetId } from '../lego/presets';
import { createLegoBlockPreset } from '../lego/catalog';
import type { ComposedBlock, SceneData } from '../../types/stem';

export const ASSET_GROUP_LABELS: Record<StemIconGroup, string> = {
  physics: 'Vật lý', chemistry: 'Hóa học', biology: 'Sinh học', earth: 'Khoa học Trái Đất',
  math: 'Toán học', technology: 'Công nghệ / Tin học', engineering: 'Kỹ thuật', general: 'Chung',
};
export type BuiltInAsset = { id: string; name: string; group: StemIconGroup; tags: readonly string[]; description: string; source: string } & (
  | { kind: 'icon'; iconName: string }
  | { kind: 'block'; preset: LegoPresetId }
  | { kind: 'director'; directorId: AssetId }
);
const DIRECTOR_LABELS: Record<AssetId, string> = {
  glow_body: 'Khối phát sáng', mascot: 'Nhân vật trợ giảng', callout: 'Ô chú thích', arrow: 'Mũi tên',
  label: 'Nhãn', kinetic_number: 'Số liệu chuyển động', force_vector: 'Vector lực', orbit_path: 'Quỹ đạo',
  pendulum: 'Con lắc', lens: 'Thấu kính', wave: 'Sóng', atom: 'Nguyên tử', molecule: 'Phân tử',
  flask: 'Bình thí nghiệm', element_tile: 'Ô nguyên tố',
};

/** Index existing assets rather than copying or inventing another renderer catalog. */
export const BUILT_IN_ASSETS: BuiltInAsset[] = [
  ...STEM_ICONS.map(icon => ({ id: `icon:${icon.name}`, kind: 'icon' as const, iconName: icon.name,
    name: icon.label, group: icon.group, tags: [icon.name, icon.label],
    description: 'Biểu tượng STEM dạng vector, có thể đổi nhãn và kích thước trong cảnh.', source: 'Phosphor Icons' })),
  ...LEGO_PRESETS.map(preset => ({ id: `lego:${preset.id}`, kind: 'block' as const, preset: preset.id,
    name: preset.label, group: 'general' as const, tags: [preset.id, 'lego', preset.label], description: preset.description, source: 'STEMotion' })),
  ...(Object.keys(registry.assets) as AssetId[]).map(id => ({ id: `director:${id}`, kind: 'director' as const,
    directorId: id, name: DIRECTOR_LABELS[id], group: registry.assets[id].subject as StemIconGroup,
    tags: [id, ...registry.assets[id].tags], description: 'Asset hoạt họa dùng trong bố cục Director có các slot tương thích.', source: 'STEMotion' })),
];
const BY_ID = new Map(BUILT_IN_ASSETS.map(asset => [asset.id, asset]));
export const findBuiltInAsset = (id: string) => BY_ID.get(id);
const normalize = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[_:-]/g, ' ');
export function searchAssets(query: string, kind = 'all', group = 'all'): BuiltInAsset[] {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return BUILT_IN_ASSETS.filter(asset => (kind === 'all' || asset.kind === kind) && (group === 'all' || asset.group === group)
    && terms.every(term => normalize([asset.name, asset.id, ASSET_GROUP_LABELS[asset.group], ...asset.tags].join(' ')).includes(term)));
}

export function assetInsertError(scene: SceneData, asset: BuiltInAsset): string | null {
  if (asset.kind === 'director') return 'Asset này cần slot của bố cục Director; hiện chỉ hỗ trợ xem trước trong kho.';
  if (scene.visualPlan) return 'Cảnh đang dùng bố cục Director. Chưa hỗ trợ chèn khối Lego vào bố cục này.';
  if (scene.type === 'COMPOSED' && scene.blocks.length >= 12) return 'Cảnh đã đủ 12 khối. Hãy xóa một khối trước khi thêm.';
  return null;
}
export function createAssetBlock(asset: BuiltInAsset, seed: number): ComposedBlock {
  if (asset.kind === 'director') throw new Error('Director assets require a compatible slot.');
  const block = createLegoBlockPreset(asset.kind === 'block' ? asset.preset : 'icon', seed);
  return asset.kind === 'icon' ? { ...block, icon: { name: asset.iconName, label: asset.name }, text: asset.name } : block;
}
export function appendAssetToScene(scene: SceneData, assetId: string): SceneData {
  const asset = findBuiltInAsset(assetId);
  if (!asset) throw new Error('Asset không tồn tại trong danh mục.');
  const error = assetInsertError(scene, asset);
  if (error) throw new Error(error);
  const blocks = scene.type === 'COMPOSED' ? scene.blocks : scene.extraBlocks || [];
  const block = createAssetBlock(asset, blocks.length + 1);
  return scene.type === 'COMPOSED' ? { ...scene, blocks: [...blocks, block] } : { ...scene, extraBlocks: [...blocks, block] };
}
export function sceneAssetUsage(scene: SceneData): Record<string, number> {
  const counts: Record<string, number> = {};
  const add = (id: string) => { if (BY_ID.has(id)) counts[id] = (counts[id] || 0) + 1; };
  const blocks = [...(scene.type === 'COMPOSED' ? scene.blocks : []), ...(scene.extraBlocks || [])];
  for (const block of blocks) {
    if (LEGO_PRESETS.some(preset => preset.id === block.kind)) add(`lego:${block.kind}`);
    if (block.icon) add(`icon:${block.icon.name}`);
    for (const icon of block.icons || []) add(`icon:${icon.name}`);
  }
  if (scene.type === 'ILLUSTRATED_EXPLAINER') for (const icon of scene.icons) add(`icon:${icon.name}`);
  for (const asset of scene.visualPlan?.assets || []) add(`director:${asset.asset_id}`);
  return counts;
}
