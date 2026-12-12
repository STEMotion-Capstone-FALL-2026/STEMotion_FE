import { useEffect, useState } from 'react';
import { stemError } from '../../services/stemClient';
import { AlertTriangle, X } from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import type { StemValidationFinding } from '../../types/stem';
import { UNKNOWN_LABEL, fieldLabel, findingMessage, stemErrorDetail, stemErrorTitle } from './stemLabels';
import { notifyError, notifyWarn } from '../../lib/toast';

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
  /** Jump directly to the matching sub-tab & input inside StemBriefPanel (Click-to-Fix). */
  onJumpToFinding?: (finding: StemValidationFinding) => void;
  /** Open the StemBriefPanel tab directly from a STEM_VALIDATION_FAILED banner. */
  onOpenStemBrief?: () => void;
  /** Render STEM_VALIDATION_FAILED as a centered popup modal instead of an inline banner (WriterStudio submit). */
  validationModal?: boolean;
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
}

export function StemErrorNotice({
  error,
  onReload,
  onDashboard,
  onRetryReady,
  onJumpToFinding,
  onOpenStemBrief,
  validationModal = false,
  phase = 'SCRIPT',
  reloading = false,
  reloadError = null,
  inline = false,
  onDismiss,
}: StemErrorNoticeProps) {
  const e = stemError(error);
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
  const isValidationModal = Boolean(error) && validationModal && e.code === 'STEM_VALIDATION_FAILED';
  const staleTitle =
    phase === 'VIDEO'
      ? 'Bản dựng đã thay đổi trong lúc bạn chấm'
      : 'Kịch bản đã thay đổi trong lúc bạn chấm';

  const useModal = (Boolean(error) && e.status === 409 && !inline) || isValidationModal;
  useEffect(() => {
    if (!error || useModal) return;
    if (isStaleFingerprint) {
      notifyWarn(staleTitle);
      return;
    }
    if (e.code === 'STEM_VALIDATION_FAILED') {
      const count = friendlyFindings(e.findings).length;
      notifyError(
        count > 0
          ? `Hồ sơ STEM còn ${count} mục chưa đạt yêu cầu. Vui lòng kiểm tra và bổ sung.`
          : stemErrorTitle(e)
      );
      return;
    }
    const title = stemErrorTitle(e);
    const detail = stemErrorDetail(e, title);
    notifyError(detail && detail !== title ? `${title} ${detail}` : title);
  }, [error]);
  const dialog = useDialog(
    useModal,
    isValidationModal
      ? 'Hồ sơ STEM chưa đủ điều kiện gửi duyệt'
      : isStaleFingerprint
      ? staleTitle
      : 'Xung đột phiên bản STEM',
    isValidationModal ? onRetryReady : undefined
  );

  if (!error) return null;

  if (isStaleFingerprint) {
    const staleBody = (
      <div className="space-y-2.5 text-[13px]">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="font-bold text-amber-950 text-[13px] leading-snug">{staleTitle}</p>
            <p className="text-amber-900 leading-relaxed">
              Quyết định duyệt chưa được lưu. Hãy mở bản mới nhất, kiểm tra lại nội dung rồi gửi duyệt.
            </p>
            <p className="text-[13px] text-amber-800">
              Nhận xét bạn đã gõ sẽ được giữ lại theo từng tiêu chí để bạn tham khảo khi đối chiếu bản mới.
            </p>
          </div>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Đóng thông báo tạm thời"
              className="text-[13px] font-semibold text-amber-800 hover:text-amber-950 underline shrink-0 cursor-pointer"
            >
              Ẩn
            </button>
          )}
        </div>

        {reloadError && (
          <p role="alert" className="p-2 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[13px]">
            {reloadError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={reloading}
            aria-busy={reloading}
            onClick={onReload}
            className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold rounded-lg text-[13px] cursor-pointer transition-colors"
          >
            {reloading ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}
          </button>
        </div>

        <details className="text-[13px] text-amber-900/90 pt-1 border-t border-amber-200/80">
          <summary className="cursor-pointer font-semibold select-none">Chi tiết kỹ thuật</summary>
          <div className="mt-1 font-mono text-xs bg-white/70 border border-amber-200 rounded p-2 text-slate-700">
            Mã lỗi: <span>{e.code}</span>
            {e.field ? ` — ${e.field}` : ''}
          </div>
        </details>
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
        className="p-3.5 bg-amber-50 border-b border-amber-300 text-[13px] shrink-0"
      >
        {staleBody}
      </div>
    );
  }

  const title = stemErrorTitle(e);
  const detailExplanation = stemErrorDetail(e, title);
  const invalidField = e.field ? fieldLabel(e.field) : UNKNOWN_LABEL;
  const blocking = friendlyFindings(e.findings.filter((f) => f.severity === 'ERROR'));
  const advisory = friendlyFindings(e.findings.filter((f) => f.severity !== 'ERROR'));

  if (isValidationModal) {
    const closeModal = () => onRetryReady?.();
    return (
      <div
        data-testid="stem-validation-modal-backdrop"
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) closeModal();
        }}
        className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      >
        <div
          ref={dialog}
          className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden text-[13px]"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] font-extrabold text-slate-900 leading-snug">
                  Hồ sơ STEM chưa đủ điều kiện gửi duyệt
                </h3>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  Vui lòng bổ sung các mục bắt buộc bên dưới để gửi sang Reviewer
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeModal}
              aria-label="Đóng thông báo kiểm định STEM"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {blocking.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-rose-800 text-[13px]">
                  Cần bổ sung ({blocking.length} mục bắt buộc)
                </p>
                <ul className="space-y-2">
                  {blocking.map((f) => (
                    <li
                      key={`${f.text}|${f.where ?? ''}`}
                      className="bg-rose-50/60 border border-rose-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      {onJumpToFinding ? (
                        <button
                          type="button"
                          onClick={() => {
                            closeModal();
                            onJumpToFinding(f.finding);
                          }}
                          className="text-left min-w-0 flex-1 hover:underline cursor-pointer"
                        >
                          <span className="block font-semibold text-rose-900 leading-snug">{f.text}</span>
                          {f.where && (
                            <span className="block text-[13px] text-slate-500 mt-0.5">{f.where}</span>
                          )}
                        </button>
                      ) : (
                        <div className="min-w-0 flex-1">
                          <span className="block font-semibold text-rose-900 leading-snug">{f.text}</span>
                          {f.where && (
                            <span className="block text-[13px] text-slate-500 mt-0.5">{f.where}</span>
                          )}
                        </div>
                      )}
                      {onJumpToFinding && (
                        <button
                          type="button"
                          onClick={() => {
                            closeModal();
                            onJumpToFinding(f.finding);
                          }}
                          aria-label={`Điền ngay: ${f.where ?? f.text}`}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-[13px] shrink-0 cursor-pointer transition-colors shadow-2xs"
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
              <div className="space-y-1.5">
                <p className="font-semibold text-slate-600 text-[13px]">Lưu ý thêm (không chặn gửi)</p>
                <ul className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 space-y-1 list-disc pl-7 text-[13px] text-amber-800/90">
                  {advisory.map((f) => (
                    <li key={`${f.text}|${f.where ?? ''}`}>
                      <span>{f.text}</span>
                      {f.where && <span className="text-slate-500"> — {f.where}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <details className="text-[13px] text-slate-500 pt-2 border-t border-slate-100">
              <summary className="cursor-pointer font-semibold select-none">Chi tiết kỹ thuật</summary>
              <div className="mt-1.5 font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-slate-700 space-y-0.5 break-words">
                <p>Mã lỗi: {e.code}{e.field ? ` — ${e.field}` : ''}</p>
                {e.message && e.message !== title && <p>{e.message}</p>}
                {e.findings.map((f, i) => (
                  <p key={i}>[{f.ruleId}] {f.field}: {f.message}</p>
                ))}
              </div>
            </details>
          </div>

          {/* Sticky Footer */}
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={closeModal}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[13px] cursor-pointer transition-colors"
            >
              Để sau
            </button>
            {onOpenStemBrief && (
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  onOpenStemBrief();
                }}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-[13px] cursor-pointer transition-colors"
              >
                Mở Hồ Sơ STEM để bổ sung
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const content = (
    <div className="space-y-2">
      <p className="flex items-start gap-1.5 font-semibold text-slate-800 text-[13px] leading-snug">
        <AlertTriangle className="w-[18px] h-[18px] text-amber-600 shrink-0 mt-px" aria-hidden="true" />
        <span>{title}</span>
      </p>
      {invalidField !== UNKNOWN_LABEL && blocking.length === 0 && (
        <p className="text-slate-700 font-medium">Ở mục: {invalidField}</p>
      )}
      {detailExplanation && blocking.length === 0 && (
        <p className="text-slate-700 leading-relaxed">{detailExplanation}</p>
      )}
      {blocking.length > 0 && (
        <div>
          <p className="font-semibold text-rose-800">Cần bổ sung ({blocking.length}):</p>
          <ul className="mt-1 space-y-1 list-disc pl-5 text-rose-800">
            {blocking.map((f) => (
              <li key={`${f.text}|${f.where ?? ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {onJumpToFinding ? (
                    <button
                      type="button"
                      onClick={() => onJumpToFinding(f.finding)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      <span>{f.text}</span>
                      {f.where && <span className="text-slate-500"> — {f.where}</span>}
                    </button>
                  ) : (
                    <span>
                      {f.text}
                      {f.where && <span className="text-slate-500"> — {f.where}</span>}
                    </span>
                  )}
                  {onJumpToFinding && (
                    <button
                      type="button"
                      onClick={() => onJumpToFinding(f.finding)}
                      aria-label={`Điền ngay: ${f.where ?? f.text}`}
                      className="px-2 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 font-semibold text-[13px] shrink-0 cursor-pointer transition-colors"
                    >
                      Điền ngay →
                    </button>
                  )}
                </div>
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
              </li>
            ))}
          </ul>
        </div>
      )}
      {e.code === 'STEM_VALIDATION_FAILED' && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {onOpenStemBrief ? (
            <button
              type="button"
              onClick={onOpenStemBrief}
              className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-lg text-[13px] cursor-pointer transition-colors shadow-2xs"
            >
              Mở Hồ Sơ STEM để bổ sung
            </button>
          ) : (
            <p className="text-slate-600">Mở “Hồ sơ STEM” để bổ sung các mục trên rồi gửi lại.</p>
          )}
        </div>
      )}
      {e.status === 409 && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-slate-600">
            Nội dung đang nhập vẫn được giữ. Tải lại sẽ thay bằng dữ liệu mới nhất trên máy chủ.
          </p>
          <button
            type="button"
            onClick={onReload}
            className="px-3 py-1 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded text-[13px]"
          >
            Tải lại dữ liệu mới nhất
          </button>
        </div>
      )}
      {(e.status === 400 || e.status === 0) && onRetryReady && (
        <button type="button" onClick={onRetryReady} className="text-[13px] text-brand-600 underline">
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
          className="text-[13px] underline"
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
      <details className="text-[13px] text-slate-500 pt-1 border-t border-amber-200/80">
        <summary className="cursor-pointer font-semibold select-none">Chi tiết kỹ thuật</summary>
        <div className="mt-1 font-mono text-xs bg-white/70 border border-amber-200 rounded p-2 text-slate-700 space-y-0.5 break-words">
          <p>Mã lỗi: {e.code}{e.field ? ` — ${e.field}` : ''}</p>
          {e.message && e.message !== title && <p>{e.message}</p>}
          {e.findings.map((f, i) => (
            <p key={i}>[{f.ruleId}] {f.field}: {f.message}</p>
          ))}
        </div>
      </details>
    </div>
  );

  return useModal ? (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
      <div ref={dialog} className="bg-white p-5 rounded max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {content}
      </div>
    </div>
  ) : (
    <div role="alert" className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-[13px]">
      {content}
    </div>
  );
}
