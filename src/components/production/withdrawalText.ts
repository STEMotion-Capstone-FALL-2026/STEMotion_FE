import { RECONNECT_REQUIRED, type VideoFileResult, type WithdrawResponse } from '../../services/publicationService';

/** The button that repeats a withdrawal. Every message that asks for it uses this name. */
export const RETRY_WITHDRAWAL = 'Gỡ lại trên YouTube và máy kết xuất';

/** BR-NEW-E: the YouTube upload error asks for the channel to be connected again. */
export const needsReconnect = (uploadError?: string | null) => !!uploadError && uploadError.startsWith(RECONNECT_REQUIRED);

/**
 * BR-NEW-E: one line on what a withdrawal reached and what is left, for the toast after it.
 * warn: something still needs a person (reconnect the channel, remove the video, retry the files).
 */
export function describeWithdrawal(result: WithdrawResponse): { text: string; warn: boolean } {
  const youtube = result.publications.filter((p) => p.platform === 'YOUTUBE');
  const reconnect = youtube.some((p) => p.reconnectRequired || (p.manualActionRequired && needsReconnect(p.uploadError)));
  const manual = youtube.some((p) => p.manualActionRequired);
  const hidden = youtube.some((p) => p.uploadStatus === 'WITHDRAWN');
  const filesPending = result.videoFilesSettled !== true;

  const parts = ['Đã gỡ xuất bản: video rời thư viện.'];
  if (reconnect) parts.push(`Video YouTube vẫn công khai: cần kết nối lại kênh rồi bấm "${RETRY_WITHDRAWAL}", hoặc gỡ thủ công.`);
  else if (manual) parts.push(`Video YouTube chưa chuyển được sang riêng tư: bấm "${RETRY_WITHDRAWAL}" hoặc gỡ thủ công trên kênh.`);
  else if (hidden) parts.push('Video YouTube đã chuyển sang riêng tư.');
  parts.push(filesPending
    ? `Máy kết xuất chưa chặn được tệp video: mã nhúng LMS có thể vẫn phát, bấm "${RETRY_WITHDRAWAL}".`
    : 'Mã nhúng LMS đã dán ở nơi khác không còn phát.');
  return { text: parts.join(' '), warn: manual || filesPending };
}

/** BR-NEW-E: what happened to the clip's video files on the render worker, for the withdrawn bar. */
export function describeVideoFiles(settled: boolean, files: VideoFileResult[]): string {
  if (!settled) {
    return `Máy kết xuất chưa chặn được tệp video: mã nhúng LMS đã dán ở nơi khác có thể vẫn phát. Bấm "${RETRY_WITHDRAWAL}".`;
  }
  const notes = ['Tệp video đã bị chặn: mã nhúng LMS đã dán ở nơi khác không còn phát.'];
  if (files.some((f) => f.outcome === 'SHARED')) notes.push('Tệp dùng chung với video khác chưa bị gỡ được giữ lại.');
  if (files.some((f) => f.outcome === 'EXTERNAL')) notes.push('Tệp trên kho lưu trữ ngoài chỉ hết hạn theo đường dẫn có thời hạn.');
  return notes.join(' ');
}
