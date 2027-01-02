import type { SceneCaptionStyle } from '../../types/stem';

/**
 * Padding that keeps a scene's own content clear of its captions, in pixels of the
 * 1920x1080 frame. Captions take the lowest 122px (the top banner the highest 85px);
 * the rest allows for the camera move, which enlarges and shifts the scene.
 *
 * It depends on the caption style alone, not on whether captions exist yet, so the
 * editor preview has the same layout as the rendered video.
 */
export const captionSpace = (styleMode: SceneCaptionStyle = 'default'): { paddingTop?: number; paddingBottom?: number } => {
  if (styleMode === 'hidden') return {};
  return styleMode === 'top-banner' ? { paddingTop: 120 } : { paddingBottom: 168 };
};
