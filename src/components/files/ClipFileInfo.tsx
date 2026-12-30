import { useEffect, useState } from 'react';
import { FileVideo } from 'lucide-react';
import { videoMetadataService } from '../../services/videoMetadataService';
import { clipFacts, type ClipFile } from '../../utils/fileInfo';

/** Name, length, picture and size of a clip's file, so people know what they are about to download. */
export function ClipFileInfo({
  file,
  className = '',
  hideUnknownSize = false,
}: {
  file: ClipFile;
  className?: string;
  hideUnknownSize?: boolean;
}) {
  return (
    <p className={`flex items-start gap-2 text-[13px] text-slate-600 ${className}`}>
      <FileVideo aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <span className="min-w-0">
        <span className="font-semibold text-slate-800 break-words">{file.name}</span>
        <span className="block">{clipFacts(file, { hideUnknownSize })}</span>
      </span>
    </p>
  );
}

/** The file behind the video a project shows now; reads again when that video changes. */
export function useClipFile(projectId: string, videoUrl?: string | null, enabled = true): ClipFile | null {
  const [file, setFile] = useState<ClipFile | null>(null);
  useEffect(() => {
    let current = true;
    setFile(null);
    if (!enabled || !projectId || !videoUrl) return;
    videoMetadataService.get(projectId)
      .then((meta) => {
        if (!current || !meta?.fileName) return;
        setFile({ name: meta.fileName, sizeBytes: meta.fileSizeBytes, durationSec: meta.durationSec,
          width: meta.width, height: meta.height, fps: meta.fps });
      })
      .catch(() => undefined);
    return () => { current = false; };
  }, [projectId, videoUrl, enabled]);
  return file;
}
