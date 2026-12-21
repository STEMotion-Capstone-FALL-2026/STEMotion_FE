import React from 'react';
import { Sparkles, Loader2, CheckCircle2 } from 'lucide-react';
import { scriptService } from '../../services/scriptService';
import { sceneSaveQueue } from '../../services/sceneSaveQueue';
import type { GroundedAiResult } from '../../types/stem';
import { StemErrorNotice } from './StemErrorNotice';

function renderGroundedPayload(operation: GroundedAiResult['operation'], raw: unknown): React.ReactNode {
  if (!raw || typeof raw !== 'object') {
    return <p className="text-[13px] text-slate-700">{String(raw ?? 'Chưa có nội dung chi tiết.')}</p>;
  }
  const data = raw as Record<string, any>;

  if ((operation === 'generate' || operation === 'resegment') && Array.isArray(data.scenes)) {
    if (data.scenes.length === 0) {
      return <p className="text-[13px] text-slate-600">AI chưa đề xuất danh sách phân cảnh nào.</p>;
    }
    return (
      <ol className="space-y-2 text-[13px]">
        {data.scenes.map((sc: any, idx: number) => (
          <li key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
            <div className="font-bold text-slate-900">
              {idx + 1}. {sc?.title || `Cảnh ${idx + 1}`}
              {typeof sc?.suggestedDurationSec === 'number' ? ` · ${sc.suggestedDurationSec}s` : ''}
            </div>
            {(sc?.narration || sc?.narrationText) && (
              <p className="text-slate-700 leading-relaxed">{sc.narration || sc.narrationText}</p>
            )}
          </li>
        ))}
      </ol>
    );
  }

  if (operation === 'grade') {
    const suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
    return (
      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-[13px] text-slate-800">
        {data.readabilityScore !== undefined && (
          <p>
            <strong>Điểm dễ đọc:</strong> {data.readabilityScore}/100
          </p>
        )}
        {data.estimatedGrade && (
          <p>
            <strong>Cấp độ ngôn ngữ ước tính:</strong> {data.estimatedGrade}{' '}
            {typeof data.matchesTargetGrade === 'boolean'
              ? `(${data.matchesTargetGrade ? 'Phù hợp khối lớp' : 'Cần điều chỉnh'})`
              : ''}
          </p>
        )}
        {data.verdict && (
          <p>
            <strong>Nhận định sư phạm:</strong> {data.verdict}
          </p>
        )}
        {suggestions.length > 0 && (
          <ul className="list-disc pl-5 space-y-0.5 text-slate-700">
            {suggestions.map((s: unknown, idx: number) => (
              <li key={idx}>{String(s)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (operation === 'extract') {
    const concepts = Array.isArray(data.concepts) ? data.concepts : [];
    return concepts.length === 0 ? (
      <p className="text-[13px] text-slate-600">Chưa trích xuất được khái niệm STEM nào từ nội dung hiện tại.</p>
    ) : (
      <div className="flex flex-wrap gap-1.5">
        {concepts.map((c: any, idx: number) => (
          <span
            key={idx}
            className="px-2.5 py-1 rounded-lg bg-brand-50 border border-brand-200 text-[13px] text-brand-900 font-medium"
          >
            <strong>{c?.name || `Khái niệm ${idx + 1}`}</strong>
            {c?.category ? ` · ${c.category}` : ''}
            {c?.importance ? ` (${c.importance})` : ''}
          </span>
        ))}
      </div>
    );
  }

  if (operation === 'terms') {
    const issues = Array.isArray(data.issues) ? data.issues : [];
    return issues.length === 0 ? (
      <p className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-800 flex items-center gap-1.5">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Không phát hiện mâu thuẫn thuật ngữ hay sai sót khái niệm khoa học.</span>
      </p>
    ) : (
      <ul className="space-y-1.5 text-[13px]">
        {issues.map((iss: any, idx: number) => (
          <li key={idx} className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-950 space-y-0.5">
            <div className="font-bold">
              [{iss?.severity || 'Lưu ý'}] {iss?.term || 'Thuật ngữ'}
            </div>
            {iss?.issue && <p>{iss.issue}</p>}
            {iss?.suggestion && <p className="text-xs text-amber-800 italic">Gợi ý: {iss.suggestion}</p>}
          </li>
        ))}
      </ul>
    );
  }

  const entries = Object.entries(data);
  if (entries.length === 0) {
    return <p className="text-[13px] text-slate-600">Không có gợi ý bổ sung.</p>;
  }
  return (
    <ul className="space-y-1 text-[13px] text-slate-700 list-disc pl-5">
      {entries.map(([k, v]) => (
        <li key={k}>
          <strong>{k}:</strong> {typeof v === 'string' || typeof v === 'number' ? String(v) : JSON.stringify(v)}
        </li>
      ))}
    </ul>
  );
}

export function StemGroundedAiPanel({ projectId, isWriter }: { projectId: string; isWriter: boolean }) {
  const [operation, setOperation] = React.useState<GroundedAiResult['operation']>('terms');
  const [result, setResult] = React.useState<GroundedAiResult | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  const [decision, setDecision] = React.useState('');
  const request = React.useRef(0);

  React.useEffect(() => {
    request.current++;
    setResult(null);
    setDecision('');
    setError(null);
    setBusy(false);
    return () => {
      request.current++;
    };
  }, [projectId]);

  const generate = async () => {
    const id = ++request.current;
    setBusy(true);
    setError(null);
    setResult(null);
    setDecision('');
    try {
      await sceneSaveQueue.flush(projectId);
      const target = await scriptService.getStemTarget(projectId);
      const brief = await scriptService.getStemBrief(projectId, target.versionId);
      if (!brief.briefId) throw new Error('Cần lưu hồ sơ STEM nháp trước khi yêu cầu gợi ý.');
      const value = await scriptService.getGroundedSuggestion(projectId, operation, {
        scriptVersionId: target.versionId,
        expectedScriptRevision: target.scriptRevision,
        expectedBriefRevision: brief.revision,
        expectedModeRevision: brief.modeRevision,
      });
      if (request.current === id) setResult(value);
    } catch (e) {
      if (request.current === id) setError(e);
    } finally {
      if (request.current === id) setBusy(false);
    }
  };

  const decide = async (value: 'ACCEPTED' | 'IGNORED') => {
    if (!result?.requestId) return;
    const id = request.current;
    setBusy(true);
    setError(null);
    try {
      await scriptService.decideAiRequest(result.requestId, value, {
        projectId,
        target: result.grounding.target,
        contextDigest: result.grounding.contextDigest,
      });
      if (id === request.current) setDecision(value);
    } catch (e) {
      if (id === request.current) setError(e);
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  return (
    <section aria-label="AI theo hồ sơ STEM" className="mt-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-[13px]">
      <div className="flex items-center gap-2">
        <Sparkles className="w-[18px] h-[18px] text-brand-600 shrink-0" />
        <h3 className="font-bold text-[15px] text-slate-900">AI theo hồ sơ STEM</h3>
      </div>
      <p className="text-slate-600 leading-relaxed">
        Gợi ý nháp, chưa thẩm định. AI dùng bản kịch bản và hồ sơ đã lưu trên máy chủ. Hãy lưu hồ sơ STEM trước khi yêu cầu.
      </p>
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex items-center gap-2 font-semibold text-slate-700">
          <span>Loại gợi ý</span>
          <select
            aria-label="Loại gợi ý STEM"
            value={operation}
            disabled={busy || !isWriter}
            onChange={(e) => setOperation(e.target.value as GroundedAiResult['operation'])}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-[13px] font-normal text-slate-800 focus:outline-none focus:border-brand-500 disabled:bg-slate-100"
          >
            <option value="generate">Gợi ý kịch bản</option>
            <option value="resegment">Gợi ý phân cảnh</option>
            <option value="grade">Ngôn ngữ theo lớp</option>
            <option value="extract">Khái niệm STEM</option>
            <option value="terms">Thuật ngữ và điểm cần xem lại</option>
          </select>
        </label>
        <button
          type="button"
          disabled={!isWriter || busy}
          onClick={() => void generate()}
          className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-[13px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{busy ? 'Đang xử lý…' : 'Yêu cầu gợi ý theo hồ sơ'}</span>
        </button>
      </div>
      <StemErrorNotice
        error={error}
        onReload={() => {
          setError(null);
          setResult(null);
        }}
        onRetryReady={() => setError(null)}
      />
      {error != null && <p className="text-slate-600">Bạn vẫn có thể chỉnh sửa và lưu kịch bản thủ công.</p>}
      {result && (
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500 font-medium">
            Chưa thẩm định · Mục tiêu: {result.grounding.objectiveKeys.join(', ') || 'Chưa khai báo'} · Nhiệm vụ:{' '}
            {result.grounding.activityKeys.join(', ') || 'Chưa khai báo'}
          </p>
          <div className="max-h-80 overflow-y-auto">{renderGroundedPayload(result.operation, result.result)}</div>
          <p className="text-xs text-slate-500">
            Chấp nhận chỉ ghi nhận lựa chọn. Kịch bản chưa tự thay đổi; hãy biên tập và dùng Lưu nháp hiện hữu.
          </p>
          {result.requestId && !decision && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('ACCEPTED')}
                className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-semibold text-[13px] cursor-pointer"
              >
                Chấp nhận gợi ý STEM
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide('IGNORED')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 font-medium text-[13px] cursor-pointer"
              >
                Bỏ qua gợi ý STEM
              </button>
            </div>
          )}
          {decision && <p role="status" className="text-emerald-700 font-semibold">Đã ghi nhận lựa chọn. Kịch bản chưa tự thay đổi.</p>}
        </div>
      )}
    </section>
  );
}
