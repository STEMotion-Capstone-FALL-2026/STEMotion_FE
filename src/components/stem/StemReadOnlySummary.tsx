import React, { useEffect, useState } from 'react';
import { BookOpen, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { STEMScript, StemViewResponse } from '../../types/stem';
import { scriptService } from '../../services/scriptService';
import type { Status } from '../../lib/status';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { StatusBadge } from '../ui/StatusBadge';
import { useStemTarget } from './useStemTarget';
import { StemErrorNotice } from './StemErrorNotice';
import { getArtifactStatus } from '../../services/stemClient';
import { notifyError } from '../../lib/toast';
import { reviewService } from '../../services/reviewService';
import type { StemArtifactStatus } from '../../types/stem';
import {
  channelLabel,
  componentLabel,
  contextLabel,
  fieldLabel,
  findingMessage,
  freshnessLabel,
  integrityLabel,
  modeLabel,
  readinessLabel,
  reasonLabel,
  routeLabel,
  severityLabel,
} from './stemLabels';

export function StemReadOnlySummary({
  script,
  compositionVersionNo,
  compositionRevision,
  compact = false,
  children,
}: {
  script: STEMScript;
  compositionVersionNo?: number;
  compositionRevision?: number;
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const { target, error: targetError } = useStemTarget(script.id, script.currentVersionNo ?? script.version);
  const [view, setView] = useState<StemViewResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(false);
  const [artifact, setArtifact] = useState<StemArtifactStatus | null>(null);
  const [artifactError, setArtifactError] = useState(false);
  const [qa, setQa] = useState<Awaited<ReturnType<typeof reviewService.getQaReport>> | null>(null);
  const showFinalArtifactCard =
    Boolean(script.videoUrl) && (script.videoStatus === 'APPROVED' || script.videoStatus === 'PUBLISHED');

  useEffect(() => {
    let current = true;
    setArtifact(null);
    setQa(null);
    setArtifactError(false);
    if (!showFinalArtifactCard) {
      return () => {
        current = false;
      };
    }
    void getArtifactStatus(script.id)
      .then((result) => {
        if (current) setArtifact(result);
      })
      .catch(() => {
        if (current) {
          setArtifactError(true);
          notifyError('Không kiểm tra được hồ sơ STEM có bị thay đổi hay không. Hãy tải lại trang.');
        }
      });
    void reviewService
      .getQaReport(script.id)
      .then((result) => {
        if (current) setQa(result);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [script.id, script.videoUrl, script.videoStatus, script.draftRevision, compositionRevision, reload, showFinalArtifactCard]);

  useEffect(() => {
    let current = true;
    setView(null);
    setError(null);
    if (target) {
      void scriptService
        .getStemBrief(script.id, target.versionId)
        .then((result) => {
          if (current) setView(result);
        })
        .catch((err) => {
          if (current) setError(err);
        });
    }
    return () => {
      current = false;
    };
  }, [script.id, target?.versionId, script.draftRevision, reload]);

  const blocked =
    showFinalArtifactCard &&
    (artifact?.integrity === 'MISMATCH' || artifact?.publishEligibility.route === 'BLOCKED');
  const stale = showFinalArtifactCard ? artifact?.freshness === 'NEEDS_REVIEW' : view?.readiness === 'NEEDS_REVIEW';
  const modeChanged = Boolean(
    showFinalArtifactCard &&
      artifact?.snapshotOrigin.capturedMode &&
      artifact?.snapshotOrigin.effectiveMode &&
      artifact.snapshotOrigin.capturedMode !== artifact.snapshotOrigin.effectiveMode
  );
  const qaHasFindings = Boolean(qa && Array.isArray(qa.findings) && qa.findings.length > 0);
  const qaFailCount = qa
    ? qaHasFindings
      ? qa.findings.filter((f) => f.severity === 'FAIL' && f.check !== 'RENDER_FRESHNESS').length
      : qa.failCount
    : 0;
  const qaPassed = qa ? (qaHasFindings ? qaFailCount === 0 : qa.passed) : true;
  const tone = blocked
    ? 'border-rose-200 bg-rose-50/90 text-rose-900 border-l-4 border-l-rose-500'
    : stale
      ? 'border-amber-200 bg-amber-50/90 text-amber-950 border-l-4 border-l-amber-500'
      : 'border-emerald-200 bg-emerald-50/90 text-emerald-950 border-l-4 border-l-emerald-500';
  const brief = view?.brief;
  const status: Status = blocked ? { label: 'Cần kiểm tra', tone: 'danger' }
    : stale ? { label: 'Cần xem lại', tone: 'warn' }
    : brief && view ? { label: readinessLabel(view.readiness), tone: 'success' }
    : { label: 'Chưa có hồ sơ', tone: 'neutral' };

  const content = (
      <div className="space-y-3 text-sm">
        {children && <Notice tone="info">{children}</Notice>}
        <StemErrorNotice error={targetError ?? error} onReload={() => setReload((n) => n + 1)} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Card 1: Tình trạng STEM */}
          <section
            aria-label="Tình trạng STEM"
            className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                {blocked ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                ) : stale ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                )}
                <span>Tình trạng kiểm định</span>
              </span>
              {view && (
                <span className="text-slate-600">
                  {readinessLabel(view.readiness)} · Mức kiểm tra: <b className="text-slate-700">{modeLabel(view.effectiveMode)}</b>
                </span>
              )}
            </div>

            {!showFinalArtifactCard ? (
              <p className="text-slate-600 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 leading-relaxed">
                {script.videoStatus === 'IN_QA'
                  ? 'Đang chờ Reviewer duyệt bản dựng trên Web Player — hệ thống sẽ tự động kết xuất và đối chiếu tệp MP4 sau khi được duyệt.'
                  : 'Chưa tới bước đối chiếu xuất bản — tệp MP4 chính thức sẽ được kết xuất và gắn hồ sơ STEM sau khi duyệt.'}
              </p>
            ) : artifact ? (
              <div aria-label="Trạng thái video" className={`rounded-lg border px-3 py-2 space-y-1 leading-relaxed ${tone}`}>
                <p className="font-bold">
                  {routeLabel(artifact.publishEligibility.route)} · {freshnessLabel(artifact.freshness)}
                </p>
                <p>
                  {integrityLabel(artifact.integrity)}
                  {artifact.publishEligibility.requiresLegacyAcknowledgement && !blocked
                    ? ' · cần xác nhận nội dung chưa thẩm định khi xuất bản'
                    : ''}
                </p>
                {modeChanged && (
                  <p>
                    Mức kiểm tra STEM đã đổi từ {modeLabel(artifact.snapshotOrigin.capturedMode)} (lúc tạo video) sang{' '}
                    {modeLabel(artifact.snapshotOrigin.effectiveMode)}.
                  </p>
                )}
                {artifact.reasons.map((reason) => (
                  <p key={reason}>
                    • {reasonLabel(reason)}
                  </p>
                ))}
              </div>
            ) : artifactError ? (
              <p className="text-slate-600">
                Chưa đọc được trạng thái video; máy chủ sẽ kiểm tra lại khi duyệt hoặc xuất bản.
              </p>
            ) : (
              <p className="text-slate-600">Đang đọc trạng thái video…</p>
            )}

            {showFinalArtifactCard && qa && (
              <p
                aria-label="Kiểm tra kỹ thuật"
                className={`rounded-lg px-2.5 py-1.5 border ${
                  qaPassed
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-800'
                }`}
              >
                Kiểm tra kỹ thuật video: {qaPassed ? 'Đạt' : 'Chưa đạt'} · {qaFailCount} lỗi · {qa.warnCount} cảnh báo. Phần này không đánh giá nội dung STEM.
              </p>
            )}

            {compositionVersionNo !== undefined && target && compositionVersionNo !== target.versionNo && (
              <p role="alert" className="font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Bản dựng làm từ kịch bản lần {compositionVersionNo}, kịch bản hiện tại là lần {target.versionNo}. Hãy kiểm tra lại trước khi duyệt.
              </p>
            )}

            {!view && <p className="text-slate-600">Chưa tải được hồ sơ STEM.</p>}
          </section>

          {/* Card 2: Kiểm tra STEM */}
          {view && (
            <section
              aria-label="Kiểm tra STEM"
              className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
            >
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-brand-600" />
                <span>Kiểm tra STEM</span>
              </p>
              {view.findings.length === 0 ? (
                <p className="text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2">
                  Không có điều gì cần lưu ý.
                </p>
              ) : (
                <ul className={`space-y-1.5 ${view.effectiveMode === 'OFF' ? 'opacity-60' : ''}`}>
                  {view.findings.map((f, i) => (
                    <li
                      key={i}
                      className={`rounded-lg px-2.5 py-1.5 border leading-snug ${
                        f.severity === 'ERROR'
                          ? 'bg-rose-50/80 border-rose-200 text-rose-900'
                          : 'bg-amber-50/80 border-amber-200 text-amber-900'
                      }`}
                    >
                      <span
                        className={`inline-block font-bold mr-1 ${
                          f.severity === 'ERROR' ? 'text-rose-700' : 'text-amber-800'
                        }`}
                      >
                        {severityLabel(f.severity)}
                      </span>
                      · {fieldLabel(f.field)}: {findingMessage(f)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-slate-600 pt-1">
                Kết quả kiểm tra không phải chứng nhận STEM
                {view.effectiveMode === 'STRICT' ? '' : ' và không chặn việc duyệt ở chế độ hiện tại'}.
              </p>
            </section>
          )}
        </div>

        {/* Card 3: Nội dung bài học */}
        {view && (
          <section
            aria-label="Nội dung bài học"
            className="space-y-2 rounded-lg border border-slate-200 bg-white p-3"
          >
            <p className="font-bold text-slate-800">Nội dung bài học</p>
            {!brief ? (
              <p className="text-slate-600">
                Dự án chưa có hồ sơ STEM; hệ thống không tự suy ra bối cảnh từ dữ liệu cũ.
              </p>
            ) : (
              <div className="space-y-2 text-slate-700 leading-relaxed">
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-medium text-slate-800">
                    Bối cảnh chính: {brief.context.primary ? contextLabel(brief.context.primary.key) : 'Chưa chọn'}
                    {brief.context.primary?.condition ? ` — ${brief.context.primary.condition}` : ''}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-medium text-slate-800">
                    Kênh sử dụng: {brief.distributionChannels.length
                      ? brief.distributionChannels.map(channelLabel).join(', ')
                      : 'Chưa chọn'}
                  </span>
                </div>

                {brief.context.secondary.map((c, i) => (
                  <p key={i}>
                    Bối cảnh phụ: {contextLabel(c.key)}
                    {c.condition ? ` — ${c.condition}` : ''}
                    {c.adaptations ? ` (điều chỉnh: ${c.adaptations})` : ''}
                  </p>
                ))}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <p className="rounded-lg bg-slate-50 border border-slate-200/80 px-2.5 py-1.5">
                    <span className="font-semibold text-slate-800">Phạm vi video: </span>
                    {brief.scopeOfClip || 'Chưa ghi'}
                  </p>
                  <p className="rounded-lg bg-amber-50/60 border border-amber-200/80 px-2.5 py-1.5 text-amber-950">
                    <span className="font-semibold">Lưu ý an toàn: </span>
                    {brief.safetyNotes || 'Chưa ghi'}
                  </p>
                </div>

                {brief.objectives.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1">
                    {brief.objectives.map((o) => (
                      <li key={o.key}>
                        Học sinh {o.learnerAction || '(chưa ghi hành động)'} — minh chứng:{' '}
                        {o.observableEvidence || 'chưa ghi'}
                      </li>
                    ))}
                  </ul>
                )}

                {brief.contributions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {brief.contributions.map((c) => (
                      <p key={c.component} className="px-2.5 py-1 rounded-lg bg-brand-50/60 border border-brand-100 text-slate-700">
                        <span className="font-semibold text-brand-800">{componentLabel(c.component)}:</span>{' '}
                        {c.explanation || 'Chưa giải thích'}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
  );

  if (!compact) return <section aria-label="Hồ sơ STEM" className="rounded-lg border border-slate-200 bg-white p-4 text-sm">{content}</section>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm" title={blocked ? 'Cần kiểm tra trước khi xuất bản' : undefined}>
        <BookOpen aria-hidden="true" className="h-4 w-4" /> Hồ sơ STEM {view && <StatusBadge status={status} className="h-5" />}
      </button>
      {open && <Dialog title="Hồ sơ STEM" icon={BookOpen} size="xl" onClose={() => setOpen(false)}>{content}</Dialog>}
    </>
  );
}
