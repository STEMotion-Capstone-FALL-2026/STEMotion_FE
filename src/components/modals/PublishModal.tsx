import { useActionGuard } from '../../hooks/useActionGuard';
import { projectStatus } from '../../lib/status';
import React, { useEffect, useRef, useState } from 'react';
import { Download, Send } from 'lucide-react';
import { STEMScript } from '../../types/stem';
import { projectService } from '../../services/projectService';
import { publicationService } from '../../services/publicationService';
import { reviewService, type QaReport } from '../../services/reviewService';
import { getArtifactStatus, artifactExpectation, stemMutationKey } from '../../services/stemClient';
import type { StemArtifactStatus } from '../../types/stem';
import { ApiError } from '../../services/apiClient';
import { StemErrorNotice } from '../stem/StemErrorNotice';
import { freshnessLabel, integrityLabel, reasonLabel } from '../stem/stemLabels';
import { workspaceService } from '../../services/workspaceService';
import type { PublicationResponse } from '../../services/publicationService';
import { YouTubeChannelPanel } from '../youtube/YouTubeChannelPanel';
import { YouTubeMetadataForm, initialYouTubeForm, toMetadata, youtubeFormProblem, type YouTubeFormState } from '../youtube/YouTubeMetadataForm';
import { YouTubeUploadStatus } from '../youtube/YouTubeUploadStatus';
import { isYoutubeUnavailable, youtubeErrorMessage } from '../youtube/youtubeErrors';
import { notifyError, type AppToastType } from '../../lib/toast';
import { ClipFileInfo, useClipFile } from '../files/ClipFileInfo';
import { clipDownloadUrl } from '../../utils/fileInfo';
import { Dialog } from '../ui/Dialog';
import { Notice } from '../ui/Notice';
import { StatusBadge } from '../ui/StatusBadge';

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  script: STEMScript;
  onNotify: (message: string, type?: AppToastType) => void;
  selectedScene?: any;
  canPublish?: boolean;
  onPublished?: () => Promise<void>;
}

/** Download the existing server artifact. Rendering is requested in Producer. */
export const PublishModal: React.FC<PublishModalProps> = ({ isOpen, onClose, script, onNotify, canPublish = false, onPublished }) => {
  const actions = useActionGuard();
  const [busy, setBusy] = useState(false);
  const [embedCode, setEmbedCode] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [artifact,setArtifact]=useState<StemArtifactStatus|null>(null);
  const [acknowledged,setAcknowledged]=useState(false);
  const [publicationError,setPublicationError]=useState<unknown>(null);
  const publishRetry=useRef<{payload:string;key:string}|null>(null);
  const [youtubeOn,setYoutubeOn]=useState(false);
  const [ytForm,setYtForm]=useState<YouTubeFormState>(()=>initialYouTubeForm(script.title));
  const [ytError,setYtError]=useState<string|null>(null);
  const [ytUnavailable,setYtUnavailable]=useState(false);
  const [ytResult,setYtResult]=useState<PublicationResponse|null>(null);
  const [ytRetrying,setYtRetrying]=useState(false);
  // True when the send is the clip's first one to YouTube (published to the library only), not a retry.
  const [ytFirstSend,setYtFirstSend]=useState(false);
  // A retry happens after the clip is PUBLISHED, when the modal no longer holds the artifact status:
  // it is read again, and an UNVERIFIED clip asks for the acknowledgement again.
  const [retryArtifact,setRetryArtifact]=useState<StemArtifactStatus|null>(null);
  const [retryAck,setRetryAck]=useState(false);
  const [qaReport, setQaReport] = useState<QaReport | null>(null);
  useEffect(()=>{
    let current=true;let timer:ReturnType<typeof setTimeout>|null=null;
    setArtifact(null);setAcknowledged(false);setPublicationError(null);setQaReport(null);publishRetry.current=null;
    const poll=()=>{
      void getArtifactStatus(script.id).then(value=>{
        if(!current)return;
        setArtifact(value);
        const isOffMode=value.snapshotOrigin?.capturedMode==='OFF'&&value.snapshotOrigin?.effectiveMode==='OFF';
        if(isOffMode)setAcknowledged(true);
        if(!value.publishEligibility.allowed&&isOffMode){
          timer=setTimeout(poll,1000);
        }
      }).catch(()=>{});
    };
    if(isOpen&&canPublish&&script.videoStatus==='APPROVED'){
      poll();
      void reviewService.getQaReport(script.id).then(rep=>{if(current)setQaReport(rep);}).catch(()=>{});
    }
    return()=>{current=false;if(timer)clearTimeout(timer);};
  },[isOpen,canPublish,script.id,script.videoUrl,script.videoStatus]);
  const activeProject = useRef(script.id);
  activeProject.current = script.id;
  useEffect(() => {
    setYtUnavailable(false);
    setYtError(null);
  }, [isOpen, script.id]);
  useEffect(() => {
    setEmbedCode(null); setPublished(false); setInlineError(null);
    setYoutubeOn(false); setYtForm(initialYouTubeForm(script.title)); setYtError(null); setYtResult(null); setYtRetrying(false); setYtFirstSend(false);
  }, [script.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const workspaceId = script.workspaceId || workspaceService.getCachedWorkspaceId() || '';
  const clipFile = useClipFile(script.id, script.videoUrl, isOpen);

  if (!isOpen) return null;

  const publish = actions.wrap(async () => {
    if (busy || published) return;
    const projectId = script.id;
    setBusy(true);
    setInlineError(null);
    setPublicationError(null);
    try {
      if(artifact?.integrity==='MISMATCH'||artifact?.publishEligibility.route==='BLOCKED')throw new Error('Tệp video không khớp nội dung đã duyệt. Hãy tải lại trang và duyệt lại đúng phiên bản.');
      if(artifact?.publishEligibility.requiresLegacyAcknowledgement&&!acknowledged)throw new Error('Cần xác nhận xuất bản nội dung chưa thẩm định.');
      const expectation=artifact?artifactExpectation(artifact):undefined;
      const withYoutube=youtubeOn&&!ytUnavailable;
      if(withYoutube){const problem=youtubeFormProblem(ytForm);if(problem)throw new Error(problem);}
      setYtError(null);
      const payload=JSON.stringify([script.id,script.title,acknowledged,expectation,withYoutube?ytForm:null]);
      if(publishRetry.current?.payload!==payload)publishRetry.current={payload,key:stemMutationKey()};
      type Options={legacyUnverifiedAcknowledged:boolean;artifactExpectation?:import('../../types/stem').StemArtifactExpectation;idempotencyKey:string};
      const retryKey=publishRetry.current.key;
      // With YouTube the same request also publishes to the library: the API only publishes an APPROVED clip once.
      const send=(options?:Options)=>withYoutube
        ?publicationService.publishYoutube(script.id,toMetadata(ytForm),{retryFailedUpload:false,idempotencyKey:options?.idempotencyKey??retryKey,legacyUnverifiedAcknowledged:options?.legacyUnverifiedAcknowledged,artifactExpectation:options?.artifactExpectation})
        :options?publicationService.publishInternal(script.id,script.title,options):publicationService.publishInternal(script.id,script.title);
      let result;
      if (artifact) {
        result = await send({legacyUnverifiedAcknowledged:acknowledged,artifactExpectation:expectation,idempotencyKey:retryKey});
      } else {
        try {
          result = await send();
        } catch (err: any) {
          if (err instanceof ApiError && err.code === 'STEM_STALE_TARGET' && (err.details as any)?.reason === 'LEGACY_ACK_REQUIRED') {
            const loaded = await getArtifactStatus(script.id);
            setArtifact(loaded);
            if (loaded.snapshotOrigin?.capturedMode === 'OFF' && loaded.snapshotOrigin?.effectiveMode === 'OFF') {
              setAcknowledged(true);
              const exp = artifactExpectation(loaded);
              result = await send({ legacyUnverifiedAcknowledged: true, artifactExpectation: exp, idempotencyKey: stemMutationKey() });
            } else {
              throw err;
            }
          } else {
            throw err;
          }
        }
      }
      if (activeProject.current === projectId) {
        setEmbedCode(result.lmsEmbedCode);
        setPublished(true);
        if (withYoutube) setYtResult(result);
      }
      if (activeProject.current !== projectId) return;
      onNotify(withYoutube ? `Đã xuất bản "${script.title}" vào thư viện. Video đang được gửi lên YouTube.` : `Đã xuất bản "${script.title}" vào thư viện.`, 'success');
      try { await onPublished?.(); }
      catch { onNotify('Đã xuất bản nhưng chưa cập nhật được trạng thái. Hãy tải lại trang.', 'warn'); }
    } catch (error: any) {
      const youtubeMsg = youtubeOn ? youtubeErrorMessage(error) : null;
      if (youtubeMsg) {
        // Nothing was published: the API checks YouTube before anything else. The library-only path stays open.
        if (activeProject.current === projectId) {
          setYtError(youtubeMsg);
          if (isYoutubeUnavailable(error)) { setYtUnavailable(true); setYoutubeOn(false); }
        }
        onNotify(youtubeMsg, 'error');
        return;
      }
      const msg = error.message || 'Không xuất bản được video. Hãy thử lại.';
      if (activeProject.current === projectId) {
        if (msg.includes('qa-report') || msg.includes('Kiểm tra tự động chưa đạt')) {
          void reviewService.getQaReport(projectId).then((rep) => {
            if (activeProject.current === projectId) setQaReport(rep);
          }).catch(() => {});
        }
        if(error instanceof ApiError)setPublicationError(error);else setInlineError(msg);
      }
      onNotify(msg, 'error');
    } finally { setBusy(false); }
  });

  const retryYoutube = actions.wrap(async () => {
    if (busy) return;
    const problem = youtubeFormProblem(ytForm);
    if (problem) { setYtError(problem); notifyError(problem); return; }
    const projectId = script.id;
    setBusy(true); setYtError(null);
    try {
      if (retryArtifact?.publishEligibility.requiresLegacyAcknowledgement && !retryAck) throw new Error(ytFirstSend ? 'Cần xác nhận đăng nội dung chưa thẩm định.' : 'Cần xác nhận đăng lại nội dung chưa thẩm định.');
      const result = await publicationService.publishYoutube(script.id, toMetadata(ytForm), {
        retryFailedUpload: true, idempotencyKey: stemMutationKey(),
        ...(retryArtifact ? { legacyUnverifiedAcknowledged: retryAck, artifactExpectation: artifactExpectation(retryArtifact) } : {}),
      });
      if (activeProject.current !== projectId) return;
      setYtResult(result); setYtRetrying(false);
      onNotify(ytFirstSend ? 'Đã gửi video lên YouTube.' : 'Đã gửi lại video lên YouTube.', 'info');
    } catch (error: any) {
      const msg = youtubeErrorMessage(error) ?? error.message ?? (ytFirstSend ? 'Không gửi được lên YouTube.' : 'Không gửi lại được lên YouTube.');
      if (activeProject.current === projectId) setYtError(msg);
      onNotify(msg, 'error');
    } finally { setBusy(false); }
  });

  /** Opens the YouTube form for a clip already published: a first send, or a retry after a failed upload. */
  const openYoutubeSend = (first: boolean) => {
    setYtFirstSend(first); setYtRetrying(true); setYtError(null); setRetryAck(false); setRetryArtifact(null);
    void getArtifactStatus(script.id).then(setRetryArtifact).catch(() => setRetryArtifact(null));
  };

  const download = actions.wrap(async () => {
    if (busy) return;
    setBusy(true);
    setInlineError(null);
    try {
      const latest = await projectService.getProjectById(script.id);
      if (!latest.videoUrl) throw new Error('Chưa có video. Hãy kết xuất ở màn dựng video trước.');
      const url = new URL(latest.videoUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Đường dẫn video không hợp lệ.');
      // Keep signed object-storage URLs intact; adding query params invalidates them.
      const link = document.createElement('a');
      const name = clipFile?.name ?? `${latest.title || 'STEMotion'}.mp4`;
      link.href = clipDownloadUrl(url.href, name);
      link.download = name;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      onNotify('Trình duyệt đang tải video. Có thể cần chọn Lưu video.', 'info');
    } catch (error: any) {
      const msg = error.message || 'Không tải được video.';
      setInlineError(msg);
      onNotify(msg, 'error');
    } finally { setBusy(false); }
  });

  const needsAck = Boolean(artifact?.publishEligibility.requiresLegacyAcknowledgement);
  const retryNeedsAck = Boolean(retryArtifact?.publishEligibility.requiresLegacyAcknowledgement);
  const done = published || script.videoStatus === 'PUBLISHED';
  const hasStaleMp4 = Boolean(
    script.videoUrl && (qaReport?.findings || []).some((f) => f.check === 'RENDER_FRESHNESS')
  );
  /** Why the main button cannot be pressed yet; shown next to it. */
  const blocked = done ? null
    : !script.videoUrl
      ? script.videoStatus === 'APPROVED'
        ? 'Video đang chờ kết xuất MP4. Hãy kết xuất xong trước khi xuất bản.'
        : 'Chưa có video. Hãy kết xuất ở màn dựng video trước.'
    : script.videoStatus !== 'APPROVED' ? 'Video cần được Reviewer duyệt trước khi xuất bản.'
    : !canPublish ? 'Producer hoặc Quản trị viên xuất bản được video đã duyệt.'
    : hasStaleMp4 ? 'Tệp MP4 hiện tại thuộc bản dựng cũ. Hãy đợi kết xuất xong bản dựng mới trước khi xuất bản.'
    : artifact?.integrity === 'MISMATCH' || artifact?.publishEligibility.route === 'BLOCKED' ? 'Tệp video không khớp nội dung đã duyệt.'
    : publicationError ? 'Hãy xử lý lỗi phía trên trước.'
    : needsAck && !acknowledged ? 'Cần tích ô xác nhận nội dung chưa thẩm định.'
    : youtubeOn ? youtubeFormProblem(ytForm) : null;

  return (
    <Dialog title={`Video: ${script.title}`} label="Xuất bản video" size="lg" onClose={onClose} busy={busy}
      footer={<>
        {blocked && <p role="status" className="mr-auto min-w-0 flex-1 basis-48 text-[13px] text-slate-600">{blocked}</p>}
        <button type="button" disabled={!script.videoUrl} onClick={download} className="btn btn-secondary">
          <Download aria-hidden="true" className="h-4 w-4" /> Tải video MP4
        </button>
        {!done && (
          <button type="button" disabled={Boolean(blocked)} onClick={publish} className="btn btn-primary">
            <Send aria-hidden="true" className="h-4 w-4" /> {busy ? 'Đang xử lý…' : 'Xuất bản vào thư viện'}
          </button>
        )}
      </>}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={projectStatus(published ? { ...script, videoStatus: 'PUBLISHED' } : script)} />
        {artifact && <span className="text-slate-600">{integrityLabel(artifact.integrity)} · {freshnessLabel(artifact.freshness)}</span>}
      </div>
      {clipFile && <ClipFileInfo file={clipFile} />}

      {/* Automated pre-publish checks: the concrete findings, where they are needed. */}
      {qaReport && !qaReport.passed && (
        <Notice tone="error" title={`Kiểm định kỹ thuật tự động chưa đạt (${qaReport.failCount} lỗi). Hãy sửa rồi kết xuất lại trước khi xuất bản:`}>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            {(qaReport.findings || []).filter((f) => f.severity === 'FAIL').map((f, idx) => <li key={idx}>{f.message}</li>)}
          </ul>
        </Notice>
      )}
      <StemErrorNotice error={publicationError} onReload={() => {
        void getArtifactStatus(script.id).then(result => { setArtifact(result); setAcknowledged(false); setPublicationError(null); }).catch(error => setPublicationError(error));
      }} onRetryReady={() => setPublicationError(null)} />
      {inlineError && <Notice tone="error">{inlineError}</Notice>}

      {artifact && (artifact.verificationStatus === 'UNVERIFIED' || artifact.verificationStatus === 'LEGACY_UNMAPPED' || artifact.reasons.length > 0) && (
        <Notice tone="warn">
          {artifact.verificationStatus === 'UNVERIFIED' && <p>Hồ sơ STEM chưa được thẩm định chuyên môn.</p>}
          {artifact.verificationStatus === 'LEGACY_UNMAPPED' && <p>Video cũ chưa có liên kết với hồ sơ STEM.</p>}
          {artifact.reasons.map(reason => <p key={reason}>{reasonLabel(reason)}</p>)}
        </Notice>
      )}
      {needsAck && artifact?.integrity !== 'MISMATCH' && !done && (
        <label className="check-row items-start"><input type="checkbox" className="check mt-0.5" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />
          Tôi xác nhận xuất bản nội dung chưa được thẩm định STEM.</label>
      )}

      {canPublish && script.videoStatus === 'APPROVED' && !published && (ytUnavailable
        ? <Notice tone="info">YouTube đang tắt trên máy chủ nên chỉ xuất bản vào thư viện.</Notice>
        : <div className="space-y-3 rounded-lg border border-slate-200 p-3">
            <label className="check-row font-semibold"><input type="checkbox" className="check" checked={youtubeOn} disabled={busy} onChange={event => { setYoutubeOn(event.target.checked); setYtError(null); }} />
              Đăng kèm lên YouTube</label>
            {youtubeOn && <>
              {workspaceId && <YouTubeChannelPanel workspaceId={workspaceId} canManage={canPublish} onNotify={onNotify} />}
              <YouTubeMetadataForm value={ytForm} onChange={setYtForm} disabled={busy} />
            </>}
          </div>)}
      {ytError && <Notice tone="error">{ytError}</Notice>}
      {done && <YouTubeUploadStatus projectId={script.id} initial={ytResult}
        onRetry={canPublish ? () => openYoutubeSend(false) : undefined}
        onFirstUpload={canPublish ? () => openYoutubeSend(true) : undefined}
        retryDisabled={busy || ytRetrying} />}
      {ytRetrying && <div className="space-y-3 rounded-lg border border-slate-200 p-3">
        {ytFirstSend && workspaceId && <YouTubeChannelPanel workspaceId={workspaceId} canManage={canPublish} onNotify={onNotify} />}
        <YouTubeMetadataForm value={ytForm} onChange={setYtForm} disabled={busy} />
        {retryNeedsAck && <label className="check-row items-start">
          <input type="checkbox" className="check mt-0.5" checked={retryAck} onChange={event => setRetryAck(event.target.checked)} />
          {ytFirstSend ? 'Tôi xác nhận đăng nội dung chưa được thẩm định STEM lên YouTube.' : 'Tôi xác nhận đăng lại nội dung chưa được thẩm định STEM.'}
        </label>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setYtRetrying(false)} disabled={busy} className="btn btn-secondary btn-sm">Hủy</button>
          <button type="button" onClick={retryYoutube} disabled={busy || (retryNeedsAck && !retryAck)} className="btn btn-primary btn-sm">{ytFirstSend ? 'Gửi lên YouTube' : 'Gửi lại lên YouTube'}</button>
        </div>
      </div>}
      {embedCode && <label className="block"><span className="field-label">Mã nhúng LMS</span>
        <textarea readOnly rows={3} value={embedCode} aria-label="Mã nhúng LMS" onFocus={event => event.currentTarget.select()} className="field font-mono text-[13px]" />
        <span className="field-hint">Sao chép mã này rồi dán vào trang bài học của trường.</span>
      </label>}
    </Dialog>
  );
};
