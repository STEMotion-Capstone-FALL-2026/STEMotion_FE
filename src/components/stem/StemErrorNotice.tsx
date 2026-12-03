import React, { useEffect, useState } from 'react';
import { stemError } from '../../services/stemClient';
import { AlertTriangle } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import type { StemValidationFinding } from '../../types/stem';
import { UNKNOWN_LABEL, fieldLabel, findingMessage, stemErrorTitle } from './stemLabels';
import { canFixFinding } from './stemBriefNavigation';

/** Findings as Vietnamese sentences, one line per distinct sentence and place. */
function friendlyFindings(findings: StemValidationFinding[]) {
  const seen = new Set<string>();
  const out: { text: string; where: string | null; finding: StemValidationFinding }[] = [];
  for (const f of findings) {
    const label = fieldLabel(f.field);
    // "brief" alone only says "Hồ sơ STEM", which the title already says.
    const where = label === UNKNOWN_LABEL || f.field === 'brief' ? null : label;
    const text = findingMessage(f);
    const key = `${text}|${where ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, where, finding: f });
  }
  return out;
}

export interface StemErrorNoticeProps {
  error: unknown;
  onReload: () => void;
  onDashboard?: () => void;
  onRetryReady?: () => void;
  /** Context being reviewed so STEM_FINGERPRINT_STALE uses accurate Vietnamese wording. */
  phase?: 'SCRIPT' | 'VIDEO';
  /** Disables reload button and shows loading copy while fetching the latest version. */
  reloading?: boolean;
  /** Optional inline error when reloading the latest version fails. */
  reloadError?: string | null;
  /** Render inline (e.g. near the rubric panel) instead of a full-screen modal for 409 stale fingerprint. */
  inline?: boolean;
  /** Optional dismiss handler for inline stale notice. */
  onDismiss?: () => void;
  /** Opens the "Hồ sơ STEM" form at the field a finding is about (Writer only). */
  onFixFinding?: (finding: StemValidationFinding) => void;
  /** Opens the "Hồ sơ STEM" form (Writer only). */
  onOpenBrief?: () => void;
}

export function StemErrorNotice({
  error,
  onReload,
  onDashboard,
  onRetryReady,
  phase = 'SCRIPT',
  reloading = false,
  reloadError = null,
  inline = false,
  onDismiss,
  onFixFinding,
  onOpenBrief,
}: StemErrorNoticeProps) {
  const e = stemError(error);
  useEffect(() => {
    // Codes, fields and rule ids are for debugging, so they go to the console, not the screen.
    if (error) console.warn('[STEM]', e.status, e.code, e.field ?? '', e.findings);
  }, [error]);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    setSeconds(e.status === 429 ? e.retryAfterSeconds : 0);
  }, [error]);
  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const isStaleFingerprint = e.code === 'STEM_FINGERPRINT_STALE';
  const staleTitle =
    phase === 'VIDEO'
      ? 'Bản dựng đã thay đổi trong lúc bạn chấm'
      : 'Kịch bản đã thay đổi trong lúc bạn chấm';

  const useModal = Boolean(error) && e.status === 409 && !inline;
  const dialog = useDialog(
    useModal,
    isStaleFingerprint ? staleTitle : 'Xung đột phiên bản STEM'
  );

  if (!error) return null;

  if (isStaleFingerprint) {
    const staleBody = (
      <div className="space-y-2.5 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="font-bold text-amber-950 text-[13px] leading-snug">{staleTitle}</p>
            <p className="text-amber-900 leading-relaxed">
              Quyết định duyệt chưa được lưu. Hãy mở bản mới nhất, kiểm tra lại nội dung rồi gửi duyệt.
            </p>
            <p className="text-[11px] text-amber-800">
              Nhận xét bạn đã gõ sẽ được giữ lại theo từng tiêu chí để bạn tham khảo khi đối chiếu bản mới.
            </p>
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Đóng thông báo tạm thời"
              className="text-[11px] font-semibold text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer"
            >
              Ẩn
            </button>
          )}
        </div>

        {reloadError && (
          <p role="alert" className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px]">
            {reloadError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={reloading}
            aria-busy={reloading}
            onClick={onReload}
            className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-lg text-xs cursor-pointer transition-colors"
          >
            {reloading ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}
          </button>
        </div>

      </div>
    );

    if (useModal) {
      return (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
          <div ref={dialog} className="bg-amber-50 border border-amber-300 p-5 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
            {staleBody}
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        data-stale-fingerprint-notice="true"
        className="p-3.5 bg-amber-50 border-b border-amber-300 text-xs shrink-0"
      >
        {staleBody}
      </div>
    );
  }

  const title = stemErrorTitle(e);
  const invalidField = e.field ? fieldLabel(e.field) : UNKNOWN_LABEL;
  const blocking = friendlyFindings(e.findings.filter((f) => f.severity === 'ERROR'));
  const advisory = friendlyFindings(e.findings.filter((f) => f.severity !== 'ERROR'));

  const content = (
    <div className="space-y-2">
      <p className="flex items-start gap-1.5 font-semibold text-slate-800 text-[13px] leading-snug">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-px" aria-hidden="true" />
        <span>{title}</span>
      </p>
      {invalidField !== UNKNOWN_LABEL && blocking.length === 0 && (
        <p className="text-slate-700">Ở mục: {invalidField}</p>
      )}
      {blocking.length > 0 && (
        <div>
          <p className="font-semibold text-rose-800">Cần bổ sung ({blocking.length}):</p>
          <ul className="mt-1 space-y-0.5 list-disc pl-5 text-rose-800">
            {blocking.map((f) => (
              <li key={`${f.text}|${f.where ?? ""}`}>
                {f.text}
                {f.where && <span className="text-slate-500"> — {f.where}</span>}
                {onFixFinding && canFixFinding(f.finding) && (
                  <button
                    type="button"
                    onClick={() => onFixFinding(f.finding)}
                    aria-label={`Điền ngay: ${f.text}`}
                    className="ml-2 px-1.5 py-px rounded border border-rose-300 bg-white text-[11px] font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap"
                  >
                    Điền ngay →
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {advisory.length > 0 && (
        <div>
          <p className="font-semibold text-amber-800">Lưu ý (không chặn gửi):</p>
          <ul className="mt-1 space-y-0.5 list-disc pl-5 text-amber-800">
            {advisory.map((f) => (
              <li key={`${f.text}|${f.where ?? ""}`}>
                {f.text}
                {f.where && <span className="text-slate-500"> — {f.where}</span>}
                {onFixFinding && canFixFinding(f.finding) && (
                  <button
                    type="button"
                    onClick={() => onFixFinding(f.finding)}
                    aria-label={`Xem: ${f.text}`}
                    className="ml-2 text-[11px] font-semibold text-amber-800 underline whitespace-nowrap"
                  >
                    Xem →
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.code === 'STEM_VALIDATION_FAILED' && (onOpenBrief ? (
        <button
          type="button"
          onClick={onOpenBrief}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs"
        >
          Mở Hồ Sơ STEM để bổ sung
        </button>
      ) : (
        <p className="text-slate-600">Mở “Hồ sơ STEM” để bổ sung các mục trên rồi gửi lại.</p>
      ))}
      {e.status === 409 && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-slate-600">
            Nội dung đang nhập vẫn được giữ. Tải lại sẽ thay bằng dữ liệu mới nhất trên máy chủ.
          </p>
          <button
            type="button"
            onClick={onReload}
            className="px-3 py-1 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded text-xs"
          >
            Tải lại dữ liệu mới nhất
          </button>
        </div>
      )}
      {(e.status === 400 || e.status === 0) && onRetryReady && (
        <button type="button" onClick={onRetryReady} className="text-xs text-indigo-600 underline">
          Đã hiểu, ẩn thông báo
        </button>
      )}
      {e.status === 404 && (
        <button
          type="button"
          onClick={
            onDashboard ??
            (() => {
              window.location.hash = '';
              window.location.assign('/');
            })
          }
          className="text-xs underline"
        >
          Về Dashboard
        </button>
      )}
      {e.status === 429 && (
        <p role="status">
          Tự động lưu tạm dừng.{' '}
          {seconds > 0 ? `Đợi ${seconds} giây.` : <button type="button" onClick={onRetryReady} className="underline">Tiếp tục sửa / thử lưu lại</button>}
        </p>
      )}
    </div>
  );

  return useModal ? (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
      <div ref={dialog} className="bg-white p-5 rounded max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {content}
      </div>
    </div>
  ) : (
    <div role="alert" className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs">
      {content}
    </div>
  );
}
