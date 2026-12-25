import type { YouTubeMetadata, YouTubePrivacy } from '../../services/publicationService';
import { Select } from '../ui/Select';

export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 5000;

export interface YouTubeFormState {
  title: string;
  description: string;
  tags: string;
  privacyStatus: YouTubePrivacy;
  selfDeclaredMadeForKids: boolean;
}

export const initialYouTubeForm = (title: string): YouTubeFormState => ({
  title: title.slice(0, TITLE_MAX), description: '', tags: 'STEM', privacyStatus: 'private', selfDeclaredMadeForKids: false,
});

/** Null when the form can be sent; otherwise the reason in Vietnamese. */
export function youtubeFormProblem(form: YouTubeFormState): string | null {
  if (!form.title.trim()) return 'Cần nhập tiêu đề video YouTube.';
  if (form.title.trim().length > TITLE_MAX) return `Tiêu đề tối đa ${TITLE_MAX} ký tự.`;
  if (form.description.length > DESCRIPTION_MAX) return `Mô tả tối đa ${DESCRIPTION_MAX} ký tự.`;
  return null;
}

export const toMetadata = (form: YouTubeFormState): YouTubeMetadata => ({
  title: form.title,
  description: form.description,
  tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
  privacyStatus: form.privacyStatus,
  selfDeclaredMadeForKids: form.selfDeclaredMadeForKids,
});

interface Props {
  value: YouTubeFormState;
  onChange: (next: YouTubeFormState) => void;
  disabled?: boolean;
}

export function YouTubeMetadataForm({ value, onChange, disabled }: Props) {
  const set = <K extends keyof YouTubeFormState>(key: K, next: YouTubeFormState[K]) => onChange({ ...value, [key]: next });
  return (
    <fieldset aria-label="Thông tin video YouTube" disabled={disabled} className="space-y-3">
      <label className="block"><span className="field-label field-required">Tiêu đề YouTube</span>
        <input value={value.title} maxLength={TITLE_MAX} onChange={e => set('title', e.target.value)} className="field" />
      </label>
      <label className="block"><span className="field-label">Mô tả</span>
        <textarea value={value.description} maxLength={DESCRIPTION_MAX} rows={3} onChange={e => set('description', e.target.value)} className="field" />
      </label>
      <label className="block"><span className="field-label">Thẻ (cách nhau bằng dấu phẩy)</span>
        <input value={value.tags} onChange={e => set('tags', e.target.value)} className="field" />
      </label>
      <div><span className="field-label">Chế độ hiển thị</span>
        <Select aria-label="Chế độ hiển thị" value={value.privacyStatus} onChange={e => set('privacyStatus', e.target.value as YouTubePrivacy)}>
          <option value="private" data-hint="Chỉ người quản lý kênh xem được">Riêng tư</option>
          <option value="unlisted" data-hint="Ai có liên kết đều xem được">Không công khai</option>
          <option value="public" data-hint="Ai cũng tìm và xem được">Công khai</option>
        </Select>
        <p className="field-hint">Video có thể bị giữ ở chế độ riêng tư cho tới khi dự án Google được kiểm định.</p>
      </div>
      <label className="check-row">
        <input type="checkbox" className="check" checked={value.selfDeclaredMadeForKids} onChange={e => set('selfDeclaredMadeForKids', e.target.checked)} />
        Video dành cho trẻ em
      </label>
    </fieldset>
  );
}
