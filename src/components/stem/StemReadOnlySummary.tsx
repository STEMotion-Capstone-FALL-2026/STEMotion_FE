import React, { useEffect, useState } from 'react';
import { BookOpen, ShieldAlert, CheckCircle2, AlertTriangle, Info } from 'lucide-react';
import type { STEMScript, StemViewResponse } from '../../types/stem';
import { scriptService } from '../../services/scriptService';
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
  const [artifact, setArtifact] = useState<StemArtifactStatus | null>(null);
  const [artifactError, setArtifactError] = useState(false);
  const [qa, setQa] = useState<Awaited<ReturnType<typeof reviewService.getQaReport>> | null>(null);

  useEffect(() => {
    let current = true;
    setArtifact(null);
    setQa(null);
    setArtifactError(false);
    void getArtifactStatus(script.id)
      .then((result) => {
        if (current) setArtifact(result);
      })
      .catch(() => {
        if (current) {
          setArtifactError(true);
          notifyError('Chưa kiểm tra được trạng thái toàn vẹn của hồ sơ STEM.');
        }
      });
    if (script.videoUrl) {
      void reviewService
        .getQaReport(script.id)
        .then((result) => {
          if (current) setQa(result);
        })
        .catch(() => {});
    }
    return () => {
      current = false;
    };
  }, [script.id, script.videoUrl, script.videoStatus, script.draftRevision, compositionRevision, reload]);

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

  const blocked = artifact?.integrity === 'MISMATCH' || artifact?.publishEligibility.route === 'BLOCKED';
  const stale = artifact?.freshness === 'NEEDS_REVIEW';
  const modeChanged = Boolean(
    artifact?.snapshotOrigin.capturedMode &&
      artifact?.snapshotOrigin.effectiveMode &&
      artifact.snapshotOrigin.capturedMode !== artifact.snapshotOrigin.effectiveMode
  );
  const tone = blocked
    ? 'border-rose-200 bg-rose-50/90 text-rose-900 border-l-4 border-l-rose-500'
    : stale
      ? 'border-amber-200 bg-amber-50/90 text-amber-950 border-l-4 border-l-amber-500'
      : 'border-emerald-200 bg-emerald-50/90 text-emerald-950 border-l-4 border-l-emerald-500';
  const brief = view?.brief;
  const pillTone = blocked
    ? 'bg-rose-100 text-rose-800 border-rose-200'
    : stale
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-emerald-100 text-emerald-800 border-emerald-200';

  return (
    <details
      className={
        compact
          ? 'shrink-0 max-h-[42vh] overflow-y-auto border-b border-slate-200 bg-slate-50/90 px-4 py-2 text-xs'
          : 'rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-2xs space-y-3'
      }
      open={!compact}
    >
      <summary className="cursor-pointer select-none flex flex-wrap items-center justify-between gap-2 list-none">
        <div className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span className="font-bold text-slate-800">
            Hồ sơ STEM{!compact ? ' · Bản nháp, chưa thẩm định' : ''}
          </span>
          {compact && view && (
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pillTone}`}>
              {brief ? readinessLabel(view.readiness) : 'Chưa gắn hồ sơ'}
            </span>
          )}
          {compact && blocked && (
            <span className="px-2 py-0.5 rounded-full border border-rose-200 bg-rose-100 text-rose-800 text-[10px] font-semibold">
              Cần kiểm tra trước khi xuất bản
            </span>
          )}
        </div>
        {compact && (
          <span className="text-[11px] font-semibold text-indigo-600 hover:underline">
            Xem / thu gọn hồ sơ ▾
          </span>
        )}
      </summary>

      <div className="mt-3 max-w-5xl space-y-3">
        {children && (
          <div className="flex items-start gap-2 rounded-lg bg-sky-50/80 border border-sky-200 px-3 py-2 text-[11px] text-sky-900">
            <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
            <div>{children}</div>
          </div>
        )}
        <StemErrorNotice error={targetError ?? error} onReload={() => setReload((n) => n + 1)} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Card 1: Tình trạng STEM */}
          <section
            aria-label="Tình trạng STEM"
            className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                {blocked ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                ) : stale ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Tình trạng kiểm định</span>
              </span>
              {view && (
                <span className="text-[11px] text-slate-500">
                  {readinessLabel(view.readiness)} · Chế độ STEM: <b className="text-slate-700">{modeLabel(view.effectiveMode)}</b>
                </span>
              )}
            </div>

            {artifact ? (
              <div aria-label="Trạng thái artifact STEM" className={`rounded-lg border px-3 py-2 space-y-1 leading-relaxed ${tone}`}>
                <p className="font-bold">
                  {routeLabel(artifact.publishEligibility.route)} · {freshnessLabel(artifact.freshness)}
                </p>
                <p className="text-[11px]">
                  {integrityLabel(artifact.integrity)}
                  {artifact.publishEligibility.requiresLegacyAcknowledgement && !blocked
                    ? ' · cần xác nhận nội dung chưa thẩm định khi xuất bản'
                    : ''}
                </p>
                {modeChanged && (
                  <p className="text-[11px]">
                    Chế độ STEM đã đổi từ {modeLabel(artifact.snapshotOrigin.capturedMode)} (lúc tạo video) sang{' '}
                    {modeLabel(artifact.snapshotOrigin.effectiveMode)}.
                  </p>
                )}
                {artifact.reasons.map((reason) => (
                  <p key={reason} className="text-[11px]">
                    • {reasonLabel(reason)}
                  </p>
                ))}
              </div>
            ) : artifactError ? (
              <p className="text-[11px] text-slate-500">
                Chưa đọc được trạng thái video; máy chủ sẽ kiểm tra lại khi duyệt hoặc xuất bản.
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">Đang đọc trạng thái video…</p>
            )}

            {qa && (
              <p
                aria-label="Media QA"
                className={`text-[11px] rounded-lg px-2.5 py-1.5 border ${
                  qa.passed
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-800'
                }`}
              >
                Kiểm tra kỹ thuật video: {qa.passed ? 'Đạt' : 'Chưa đạt'} · {qa.failCount} lỗi · {qa.warnCount} cảnh báo. Kết quả kỹ thuật không phải chứng nhận STEM.
              </p>
            )}

            {compositionVersionNo !== undefined && target && compositionVersionNo !== target.versionNo && (
              <p role="alert" className="text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Bản dựng v{compositionVersionNo} khác kịch bản hiện tại v{target.versionNo}; cần rà soát lại trước khi duyệt.
              </p>
            )}

            {!view && <p className="text-[11px] text-slate-500">Chưa tải được hồ sơ STEM.</p>}
          </section>

          {/* Card 2: Kiểm tra STEM */}
          {view && (
            <section
              aria-label="Kiểm tra STEM"
              className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs"
            >
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
                <span>Kiểm tra STEM</span>
              </p>
              {view.findings.length === 0 ? (
                <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-2">
                  Không có ghi chú nào.
                </p>
              ) : (
                <ul className={`space-y-1.5 ${view.effectiveMode === 'OFF' ? 'opacity-60' : ''}`}>
                  {view.findings.map((f, i) => (
                    <li
                      key={i}
                      className={`rounded-lg px-2.5 py-1.5 border text-[11px] leading-snug ${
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
              <p className="text-[11px] text-slate-500 pt-1">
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
            className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs"
          >
            <p className="font-bold text-slate-800">Nội dung bài học</p>
            {!brief ? (
              <p className="text-[11px] text-slate-500">
                Dự án chưa có hồ sơ STEM; hệ thống không tự suy ra bối cảnh từ dữ liệu cũ.
              </p>
            ) : (
              <div className="space-y-2 text-[11px] text-slate-700 leading-relaxed">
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
                    <span className="font-semibold text-slate-800">Phạm vi clip: </span>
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
                      <p key={c.component} className="px-2.5 py-1 rounded-lg bg-indigo-50/60 border border-indigo-100 text-slate-700">
                        <span className="font-semibold text-indigo-800">{componentLabel(c.component)}:</span>{' '}
                        {c.explanation || 'Chưa giải thích'}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <details
          aria-label="Chi tiết kỹ thuật"
          className="border-t border-slate-200 pt-2 text-[11px] text-slate-500"
        >
          <summary className="cursor-pointer font-semibold select-none">Chi tiết kỹ thuật</summary>
          <div className="mt-1.5 font-mono text-[10px] bg-white border border-slate-200 rounded-lg p-2.5 space-y-0.5 text-slate-600">
            {artifact && (
              <>
                <p>Mã snapshot: {artifact.snapshotOrigin.snapshotId ?? 'chưa có (dự án cũ)'}</p>
                <p>
                  Mode lúc chụp: {artifact.snapshotOrigin.capturedMode || 'không rõ'} · mode hiện tại:{' '}
                  {artifact.snapshotOrigin.effectiveMode || 'không rõ'}
                </p>
                <p>
                  freshness {artifact.freshness} · classification {artifact.classification} · integrity{' '}
                  {artifact.integrity} · route {artifact.publishEligibility.route}
                </p>
                {artifact.reasons.length > 0 && <p>reasons: {artifact.reasons.join(', ')}</p>}
              </>
            )}
            {qa && (
              <p>
                QA đối chiếu snapshot {qa.evaluatedAgainst?.snapshotId ?? 'chưa có'} · job{' '}
                {qa.evaluatedAgainst?.jobId ?? 'không rõ'}
              </p>
            )}
            {view && (
              <p>
                readiness {view.readiness} · mode {view.effectiveMode} · brief revision {view.revision} · mode
                revision {view.modeRevision}
              </p>
            )}
            {brief && <p>Policy: {brief.policyVersionId ?? 'chưa chọn'}</p>}
            {view?.findings.map((f, i) => (
              <p key={i}>
                [{f.ruleId}] {f.field}
              </p>
            ))}
          </div>
        </details>
      </div>
    </details>
  );
}
