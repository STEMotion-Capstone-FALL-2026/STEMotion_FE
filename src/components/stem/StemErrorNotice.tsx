import { useEffect, useState } from 'react';
import { stemError } from '../../services/stemClient';
import { AlertTriangle } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { Disclosure } from '../ui/Disclosure';
import { Notice } from '../ui/Notice';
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

  const [modalDismissed, setModalDismissed] = useState(false);
  useEffect(() => {
    setModalDismissed(false);
  }, [error]);
  const useModal = ((Boolean(error) && e.status === 409 && !inline) || isValidationModal) && !modalDismissed;
  const dismiss409Modal = onDismiss ?? onRetryReady ?? (() => setModalDismissed(true));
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
          ? `Hồ sơ STEM còn ${count} mục chưa đạt yêu cầu. Hãy bổ sung rồi gửi lại.`
          : stemErrorTitle(e)
      );
      return;
    }
    const title = stemErrorTitle(e);
    const detail = stemErrorDetail(e, title);
    notifyError(detail && detail !== title ? `${title} ${detail}` : title);
  }, [error]);
  if (!error) return null;

  /** For the team when they report a problem; a teacher never needs it, so it stays closed. */
  const technical = (
    <Disclosure summary="Chi tiết kỹ thuật" summaryClassName="text-[13px] font-medium text-slate-600">
      <div className="mt-1 space-y-0.5 break-words rounded-lg border border-slate-200 bg-white p-2 font-mono text-[13px] text-slate-700">
        <p>Mã lỗi: <span>{e.code}</span>{e.field ? ` (${e.field})` : ''}</p>
        {!isStaleFingerprint && e.message && e.message !== stemErrorTitle(e) && <p>{e.message}</p>}
        {!isStaleFingerprint && e.findings.map((f, i) => <p key={i}>[{f.ruleId}] {f.field}: {f.message}</p>)}
      </div>
    </Disclosure>
  );

  if (isStaleFingerprint) {
    const reloadButton = (
      <button type="button" disabled={reloading} aria-busy={reloading} onClick={onReload} className="btn btn-primary btn-sm">
        {reloading ? 'Đang tải bản mới nhất…' : 'Mở bản mới nhất'}
      </button>
    );
    const staleBody = (
      <div className="space-y-2">
        <p>Quyết định duyệt chưa được lưu. Hãy mở bản mới nhất, kiểm tra lại nội dung rồi gửi duyệt.</p>
        <p className="text-slate-700">Nhận xét bạn đã gõ được giữ lại theo từng tiêu chí để tham khảo khi đối chiếu bản mới.</p>
        {reloadError && <Notice tone="error">{reloadError}</Notice>}
        {technical}
      </div>
    );
    if (useModal) {
      return (
        <Dialog title={staleTitle} icon={AlertTriangle} onClose={dismiss409Modal} closeLabel="Đóng thông báo" footer={<>
          <button type="button" onClick={dismiss409Modal} className="btn btn-secondary btn-sm">Đóng tạm</button>
          {reloadButton}
        </>}>
          {staleBody}
        </Dialog>
      );
    }
    return (
      <div role="alert" data-stale-fingerprint-notice="true">
        <Notice tone="warn" title={staleTitle} action={<>
          {onDismiss && <button type="button" onClick={onDismiss} aria-label="Đóng thông báo tạm thời" className="btn btn-ghost btn-sm">Ẩn</button>}
          {reloadButton}
        </>}>{staleBody}</Notice>
      </div>
    );
  }

  const title = stemErrorTitle(e);
  const detailExplanation = stemErrorDetail(e, title);
  const invalidField = e.field ? fieldLabel(e.field) : UNKNOWN_LABEL;
  const blocking = friendlyFindings(e.findings.filter((f) => f.severity === 'ERROR'));
  const advisory = friendlyFindings(e.findings.filter((f) => f.severity !== 'ERROR'));
  const closeModal = () => onRetryReady?.();

  /** What still has to be filled in, each line with a button that goes to the field. */
  const missing = blocking.length > 0 && (
    <div className="space-y-1.5">
      <p className="font-semibold text-slate-900">Cần bổ sung {blocking.length} mục</p>
      <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {blocking.map((f) => (
          <li key={`${f.text}|${f.where ?? ''}`} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <span className="block text-slate-900">{f.text}</span>
              {f.where && <span className="block text-[13px] text-slate-600">{f.where}</span>}
            </div>
            {onJumpToFinding && (
              <button type="button" aria-label={`Điền ngay: ${f.where ?? f.text}`} className="btn btn-secondary btn-sm"
                onClick={() => { if (isValidationModal) closeModal(); onJumpToFinding(f.finding); }}>Điền ngay</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
  const advice = advisory.length > 0 && (
    <div>
      <p className="font-semibold text-slate-900">Lưu ý thêm, không chặn gửi</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
        {advisory.map((f) => <li key={`${f.text}|${f.where ?? ''}`}>{f.text}{f.where && ` (${f.where})`}</li>)}
      </ul>
    </div>
  );

  if (isValidationModal) {
    return (
      <Dialog title="Hồ sơ STEM chưa đủ điều kiện gửi duyệt" icon={AlertTriangle} onClose={closeModal} closeLabel="Đóng thông báo kiểm định STEM" data-testid="stem-validation-modal-backdrop"
        footer={<>
          <button type="button" onClick={closeModal} className="btn btn-secondary">Để sau</button>
          {onOpenStemBrief && <button type="button" onClick={() => { closeModal(); onOpenStemBrief(); }} className="btn btn-primary">Mở hồ sơ STEM</button>}
        </>}>
        {missing}
        {advice}
        {technical}
      </Dialog>
    );
  }

  const content = (
    <div className="space-y-2">
      {invalidField !== UNKNOWN_LABEL && blocking.length === 0 && <p className="font-medium">Ở mục: {invalidField}</p>}
      {detailExplanation && blocking.length === 0 && <p>{detailExplanation}</p>}
      {missing}
      {advice}
      {e.code === 'STEM_VALIDATION_FAILED' && !onOpenStemBrief && <p>Mở “Hồ sơ STEM” để bổ sung các mục trên rồi gửi lại.</p>}
      {e.status === 409 && <p>Nội dung đang nhập vẫn được giữ. Tải lại sẽ thay bằng dữ liệu mới nhất trên máy chủ.</p>}
      {e.status === 429 && <p role="status">Tự động lưu đang tạm dừng.{seconds > 0 ? ` Đợi ${seconds} giây.` : ''}</p>}
      {technical}
    </div>
  );
  const action = e.code === 'STEM_VALIDATION_FAILED' && onOpenStemBrief
    ? <button type="button" onClick={onOpenStemBrief} className="btn btn-primary btn-sm">Mở hồ sơ STEM</button>
    : e.status === 409 ? <button type="button" onClick={onReload} className="btn btn-primary btn-sm">Tải lại dữ liệu mới nhất</button>
    : e.status === 404 ? <button type="button" className="btn btn-secondary btn-sm" onClick={onDashboard ?? (() => { window.location.hash = ''; window.location.assign('/'); })}>Về trang chủ</button>
    : e.status === 429 && seconds <= 0 ? <button type="button" onClick={onRetryReady} className="btn btn-secondary btn-sm">Tiếp tục sửa và lưu lại</button>
    : (e.status === 400 || e.status === 0) && onRetryReady ? <button type="button" onClick={onRetryReady} className="btn btn-secondary btn-sm">Ẩn thông báo</button>
    : null;

  return useModal
    ? <Dialog title={title} label="Xung đột phiên bản STEM" icon={AlertTriangle} onClose={dismiss409Modal} closeLabel="Đóng thông báo" footer={<>
        {e.status === 409 && <button type="button" onClick={dismiss409Modal} className="btn btn-secondary btn-sm">Đóng tạm</button>}
        {action}
      </>}>{content}</Dialog>
    : <Notice tone="error" title={title} action={action}>{content}</Notice>;
}
