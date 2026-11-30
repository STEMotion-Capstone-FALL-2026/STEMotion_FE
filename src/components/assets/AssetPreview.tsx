import React, { useMemo } from 'react';
import { Player } from '@remotion/player';
import { AbsoluteFill } from 'remotion';
import type { BuiltInAsset } from '../../remotion/assets/catalog';
import { createAssetBlock } from '../../remotion/assets/catalog';
import { ComposedScene } from '../../remotion/composed/ComposedScene';
import { DIRECTOR_ASSET_COMPONENTS } from '../../remotion/director/assetComponents';

const PreviewComposition: React.FC<{ asset: BuiltInAsset }> = ({ asset }) => {
  const block = useMemo(() => asset.kind !== 'director' ? {
    ...createAssetBlock(asset, 1), id: 'asset-preview', x: 460, y: 220, w: 1000, h: 600,
  } : null, [asset]);
  if (asset.kind === 'director') {
    const Component = DIRECTOR_ASSET_COMPONENTS[asset.directorId];
    return <AbsoluteFill style={{ background: '#10172d' }}>
      <svg viewBox="-600 -400 1200 800" width="100%" height="100%" aria-label={asset.name}>
        <Component label={asset.name} text={asset.name} value={42} />
      </svg>
    </AbsoluteFill>;
  }
  return <ComposedScene id="asset-preview" type="COMPOSED" frame="center" title={asset.name} narration="" blocks={[block!]} durationInFrames={180} />;
};

/** One real Remotion preview at a time, loaded only when the browser is opened. */
export const AssetPreview: React.FC<{ asset: BuiltInAsset }> = ({ asset }) => <Player
  key={asset.id} component={PreviewComposition} inputProps={{ asset }}
  compositionWidth={1920} compositionHeight={1080} durationInFrames={180} fps={30}
  initialFrame={45} controls loop autoPlay={false} style={{ width: '100%', aspectRatio: '16/9', borderRadius: 12 }}
/>;
