import { useEffect, useState } from 'react';
import { scriptService } from '../../services/scriptService';
import type { StemVideoOverlay } from '../../types/stem';
import { toStemOverlay } from '../../remotion/stem/stemOverlay';

/**
 * The STEM layer of a version's preview, built from its STEM brief the way the render builds it.
 * Undefined while loading; null when the version has no brief, STEM is off, or the brief cannot
 * be read (the preview then plays without the layer, never blocks).
 */
export function useStemOverlay(projectId: string | undefined, versionId: string | null | undefined, reloadKey?: unknown) {
  const [overlay, setOverlay] = useState<StemVideoOverlay | null | undefined>(undefined);
  useEffect(() => {
    if (!projectId || !versionId) {
      setOverlay(null);
      return;
    }
    let current = true;
    setOverlay(undefined);
    scriptService
      .getStemBrief(projectId, versionId)
      .then((view) => { if (current) setOverlay(toStemOverlay(view)); })
      .catch(() => { if (current) setOverlay(null); });
    return () => { current = false; };
  }, [projectId, versionId, reloadKey]);
  return overlay;
}
