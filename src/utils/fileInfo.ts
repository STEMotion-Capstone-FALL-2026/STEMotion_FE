/** What people need to know about a file before opening or sending it, in one wording for every screen. */

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** ".mp4" for "Lực ma sát.mp4"; empty when the name has no extension. */
export function fileExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/** A finished clip's file, as read from the MP4 by the render worker. */
export interface ClipFile {
  name: string;
  sizeBytes: number | null;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  fps: number | null;
}

/** "2:14 · 1920×1080 · 30 fps · 18,4 MB". Unknown size is stated unless hideUnknownSize is requested. */
export function clipFacts(file: Omit<ClipFile, 'name'>, options?: { hideUnknownSize?: boolean }): string {
  return [
    file.durationSec != null ? formatDuration(file.durationSec) : null,
    file.width != null && file.height != null ? `${file.width}×${file.height}` : null,
    file.fps ? `${file.fps} fps` : null,
    file.sizeBytes != null ? formatBytes(file.sizeBytes) : options?.hideUnknownSize ? null : 'chưa đọc được dung lượng',
  ].filter(Boolean).join(' · ');
}

/**
 * The link that saves the clip under the name shown on screen. Clips come from the render worker,
 * which takes the name in the link; any other address, such as a signed one, is left as it is.
 */
export function clipDownloadUrl(videoUrl: string, name?: string | null): string {
  let url: URL;
  try { url = new URL(videoUrl); } catch { return videoUrl; }
  if (!name || url.search || !/\/videos\/[^/]+$/.test(url.pathname)) return videoUrl;
  url.search = new URLSearchParams({ download: '1', filename: name }).toString();
  return url.href;
}

/** The one file a review comment may carry. The server checks the same rules on the file itself. */
export const ATTACHMENT_EXTENSIONS = ['.docx', '.pdf', '.png', '.jpg', '.jpeg'];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Why a file cannot be sent, or null when it can. */
export function uploadProblem(file: File, extensions: string[], maxBytes = MAX_UPLOAD_BYTES): string | null {
  if (!extensions.includes(fileExtension(file.name))) return `"${file.name}" không đúng loại. Chỉ nhận ${extensions.join(', ')}.`;
  if (file.size === 0) return `"${file.name}" là tệp trống.`;
  if (file.size > maxBytes) return `"${file.name}" nặng ${formatBytes(file.size)}, vượt quá ${maxBytes / (1024 * 1024)} MB.`;
  return null;
}

/** Hands a file the API returned to the browser's own "save" flow. */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
