import React, { createContext, useContext } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { ComposedBlock, LegoComponentLayout, LegoMotionPreset, LegoTheme, SceneData } from '../../types/stem';
import { accentAt, paletteFor, shade } from '../flat/theme';
import { useVisualTheme } from '../flat/variation';
import { OVERLAY_KINDS, layoutBlocks, timeBlocks } from '../composed/layout';
import { BlockContext, Overlay, SlottedBlock } from '../composed/blocks';

interface LegoSceneContextValue {
  scene?: SceneData;
  componentLayouts: Record<string, LegoComponentLayout>;
}

const LegoSceneContext = createContext<LegoSceneContextValue>({
  scene: undefined,
  componentLayouts: {},
});

export const useLegoScene = () => useContext(LegoSceneContext);

export const useLegoLayout = (id: string): LegoComponentLayout | undefined => {
  const { componentLayouts } = useContext(LegoSceneContext);
  return componentLayouts[id];
};

export interface LegoThemePalette {
  solid: string;
  secondary: string;
  border: string;
  bg: string;
  darkBg: string;
  text: string;
  darkText: string;
  glow: string;
}

export const THEME_ACCENTS: Partial<Record<LegoTheme, LegoThemePalette>> = {
  cyan: {
    solid: '#22D3EE',
    secondary: '#67E8F9',
    border: '#22D3EE',
    bg: 'rgba(236, 254, 255, 0.94)',
    darkBg: 'rgba(6, 52, 74, 0.88)',
    text: '#0E7490',
    darkText: '#ECFEFF',
    glow: '0 8px 28px rgba(6, 182, 212, 0.32)',
  },
  purple: {
    solid: '#C084FC',
    secondary: '#D8B4FE',
    border: '#C084FC',
    bg: 'rgba(250, 245, 255, 0.94)',
    darkBg: 'rgba(54, 18, 96, 0.88)',
    text: '#6D28D9',
    darkText: '#FAF5FF',
    glow: '0 8px 28px rgba(168, 85, 247, 0.35)',
  },
  emerald: {
    solid: '#34D399',
    secondary: '#6EE7B7',
    border: '#34D399',
    bg: 'rgba(236, 253, 245, 0.94)',
    darkBg: 'rgba(6, 58, 43, 0.88)',
    text: '#047857',
    darkText: '#ECFDF5',
    glow: '0 8px 28px rgba(16, 185, 129, 0.32)',
  },
  amber: {
    solid: '#FBBF24',
    secondary: '#FDE047',
    border: '#FBBF24',
    bg: 'rgba(255, 251, 235, 0.94)',
    darkBg: 'rgba(69, 34, 8, 0.88)',
    text: '#B45309',
    darkText: '#FFFBEB',
    glow: '0 8px 28px rgba(245, 158, 11, 0.34)',
  },
  rose: {
    solid: '#FB7185',
    secondary: '#FDA4AF',
    border: '#FB7185',
    bg: 'rgba(255, 241, 242, 0.94)',
    darkBg: 'rgba(76, 12, 36, 0.88)',
    text: '#BE123C',
    darkText: '#FFF1F2',
    glow: '0 8px 28px rgba(244, 63, 94, 0.34)',
  },
  slate: {
    solid: '#94A3B8',
    secondary: '#CBD5E1',
    border: '#94A3B8',
    bg: 'rgba(241, 245, 249, 0.94)',
    darkBg: 'rgba(15, 23, 42, 0.92)',
    text: '#334155',
    darkText: '#F8FAFC',
    glow: '0 8px 24px rgba(148, 163, 184, 0.28)',
  },
  blue: {
    solid: '#60A5FA',
    secondary: '#93C5FD',
    border: '#60A5FA',
    bg: 'rgba(239, 246, 255, 0.94)',
    darkBg: 'rgba(15, 36, 84, 0.88)',
    text: '#1D4ED8',
    darkText: '#EFF6FF',
    glow: '0 8px 28px rgba(37, 99, 235, 0.32)',
  },
  dark: {
    solid: '#38BDF8',
    secondary: '#7DD3FC',
    border: '#38BDF8',
    bg: 'rgba(15, 23, 42, 0.92)',
    darkBg: 'rgba(15, 23, 42, 0.92)',
    text: '#F8FAFC',
    darkText: '#F8FAFC',
    glow: '0 8px 24px rgba(15, 23, 42, 0.35)',
  },
};

export interface LegoBlockProps {
  id: string;
  label?: string;
  kind?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  /** Render as inline/span-friendly block or standard div */
  inline?: boolean;
  /** Apply theme box styling directly onto the wrapper when user picks a theme */
  applyThemeBox?: boolean;
}

export interface LegoPieceContextValue {
  id?: string;
  layout?: LegoComponentLayout;
  solidColor?: string;
  themePalette?: LegoThemePalette;
}

export const LegoPieceContext = createContext<LegoPieceContextValue>({});

export const useCurrentLegoPiece = () => useContext(LegoPieceContext);

const safeHex = (raw?: string): string | undefined => {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return undefined;
};

const isLightHex = (hex: string): boolean => {
  const n = parseInt(hex.slice(1, 7), 16);
  const lum = (0.299 * ((n >> 16) & 0xff) + 0.587 * ((n >> 8) & 0xff) + 0.114 * (n & 0xff)) / 255;
  return lum > 0.56;
};

const LegoMotionShell: React.FC<{
  enterDelaySec?: number;
  motionPreset?: LegoMotionPreset;
  children: React.ReactNode;
}> = ({ enterDelaySec = 0, motionPreset = 'default', children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const delayFrames = Math.max(0, Math.round(enterDelaySec * fps));

  if (delayFrames > 0 && frame < delayFrames) {
    return <div style={{ opacity: 0, pointerEvents: 'none', width: '100%', height: '100%' }}>{children}</div>;
  }

  const p = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.8 },
  });
  const since = Math.max(0, frame - delayFrames);
  const opacity = delayFrames > 0 || (motionPreset !== 'default' && motionPreset !== 'pulse' && motionPreset !== 'float')
    ? interpolate(p, [0, 0.45], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    : 1;

  let animTransform = '';
  switch (motionPreset) {
    case 'pop':
      animTransform = `scale(${(0.45 + 0.55 * p).toFixed(4)})`;
      break;
    case 'rise':
      animTransform = `translateY(${Math.round((1 - p) * 44)}px)`;
      break;
    case 'slide':
      animTransform = `translateX(${Math.round((1 - p) * -72)}px)`;
      break;
    case 'pulse':
      animTransform = `scale(${(1 + 0.035 * Math.sin(since * 0.16)).toFixed(4)})`;
      break;
    case 'float':
      animTransform = `translateY(${Math.round(Math.sin(since * 0.1) * 7)}px)`;
      break;
    default:
      if (delayFrames > 0) {
        animTransform = `translateY(${Math.round((1 - p) * 24)}px)`;
      }
      break;
  }

  return (
    <div
      data-lego-motion-shell="true"
      style={{
        opacity,
        transform: animTransform || undefined,
        transformOrigin: 'center center',
        width: '100%',
        height: '100%',
      }}
    >
      {children}
    </div>
  );
};

/**
 * Wraps any sub-component in a Remotion scene so it becomes an addressable,
 * draggable, resizable, themeable "Lego piece" on the video canvas.
 */
export const LegoBlock: React.FC<LegoBlockProps> = ({
  id,
  label,
  kind = 'part',
  children,
  style,
  className,
  inline = false,
  applyThemeBox = false,
}) => {
  const layout = useLegoLayout(id);

  if (layout?.hidden) {
    return null;
  }

  const dx = layout?.dx ?? 0;
  const dy = layout?.dy ?? 0;
  const uniformScale = layout?.scale ?? 1;
  const sx = (layout?.scaleX ?? 1) * uniformScale;
  const sy = (layout?.scaleY ?? 1) * uniformScale;
  const hasTransform = dx !== 0 || dy !== 0 || sx !== 1 || sy !== 1;
  const hasCustomTimingOrMotion =
    (typeof layout?.enterDelaySec === 'number' && layout.enterDelaySec > 0) ||
    Boolean(layout?.motionPreset && layout.motionPreset !== 'default');

  const themePalette = layout?.theme ? THEME_ACCENTS[layout.theme] : undefined;
  const customTextColor = safeHex(layout?.textColor);
  const customFrameColor = safeHex(layout?.frameColor);
  const frameBorderColor = customFrameColor
    ? shade(customFrameColor, isLightHex(customFrameColor) ? -0.25 : 0.25)
    : undefined;
  const frameAutoText = customFrameColor
    ? isLightHex(customFrameColor)
      ? '#0F172A'
      : '#FFFFFF'
    : undefined;
  const frameGlow = customFrameColor ? `0 10px 28px ${customFrameColor}55` : undefined;

  const existingTransform = style?.transform ? `${style.transform} ` : '';
  const legoTransform = hasTransform
    ? `${existingTransform}translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`
    : style?.transform;

  const mergedStyle: React.CSSProperties & Record<string, string | number | undefined> = {
    ...style,
    position: style?.position ?? 'relative',
    display: inline ? 'inline-block' : style?.display,
    transform: legoTransform,
    transformOrigin: style?.transformOrigin ?? 'center center',
    zIndex: layout?.zIndex ?? style?.zIndex,
    '--lego-font-size': layout?.fontSize ? `${layout.fontSize}px` : undefined,
    '--lego-text-color': customTextColor,
    '--lego-frame-color': customFrameColor,
    '--lego-frame-border': frameBorderColor,
    '--lego-frame-glow': frameGlow,
    '--lego-frame-auto-text': frameAutoText,
    '--lego-accent-solid': customFrameColor ?? themePalette?.solid,
    '--lego-accent-border': frameBorderColor ?? themePalette?.border,
    '--lego-accent-bg': customFrameColor ?? themePalette?.bg,
    '--lego-accent-text': customTextColor ?? frameAutoText ?? themePalette?.text,
  };

  if (layout?.fontSize) {
    mergedStyle.fontSize = layout.fontSize;
  }

  if (customFrameColor && applyThemeBox) {
    mergedStyle.borderColor = frameBorderColor;
    mergedStyle.backgroundColor = customFrameColor;
    mergedStyle.color = customTextColor ?? frameAutoText;
    mergedStyle.boxShadow = frameGlow;
  } else if (themePalette && applyThemeBox) {
    mergedStyle.borderColor = themePalette.border;
    mergedStyle.backgroundColor = themePalette.bg;
    mergedStyle.color = customTextColor ?? themePalette.text;
    mergedStyle.boxShadow = themePalette.glow;
  } else if (themePalette) {
    mergedStyle.filter = 'drop-shadow(0 6px 16px rgba(15, 23, 42, 0.08))';
  }
  if (customTextColor) {
    mergedStyle.color = customTextColor;
  }

  return (
    <LegoPieceContext.Provider value={{ id, layout, solidColor: customFrameColor ?? themePalette?.solid, themePalette }}>
      <div
        data-lego-id={id}
        data-lego-label={label || id}
        data-lego-kind={kind}
        data-lego-theme={customFrameColor ? undefined : layout?.theme}
        data-lego-frame-color={customFrameColor ? 'true' : undefined}
        data-lego-text-color={customTextColor ? 'true' : undefined}
        className={className}
        style={mergedStyle}
      >
        {hasCustomTimingOrMotion ? (
          <LegoMotionShell enterDelaySec={layout?.enterDelaySec} motionPreset={layout?.motionPreset}>
            {children}
          </LegoMotionShell>
        ) : (
          children
        )}
      </div>
    </LegoPieceContext.Provider>
  );
};

/**
 * Renders any extra freeform Lego blocks (`scene.extraBlocks`) added by the user
 * on top of a template scene.
 */
export const ExtraLegoBlocksLayer: React.FC<{ scene?: SceneData }> = ({ scene }) => {
  const visualTheme = useVisualTheme();
  const extraBlocks = scene?.extraBlocks;
  if (!extraBlocks || extraBlocks.length === 0 || !scene) {
    return null;
  }

  const totalFrames = Math.max(1, scene.durationInFrames || 180);
  // Default freeform layout for extra blocks if x/y/w/h are not explicitly set
  const blocksWithDefaultRects: ComposedBlock[] = extraBlocks.map((b, idx) => {
    if (
      typeof b.x === 'number' ||
      typeof b.y === 'number' ||
      typeof b.w === 'number' ||
      typeof b.h === 'number'
    ) {
      return b;
    }
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    return {
      ...b,
      x: 160 + col * 820,
      y: 180 + row * 260,
      w: 760,
      h: 220,
    };
  });

  const timed = timeBlocks(blocksWithDefaultRects, scene.narration || '', totalFrames);
  const rects = layoutBlocks('center', timed, scene.cardWidth);
  const palette = paletteFor('space', 0, visualTheme);
  const ctx: BlockContext = {
    palette,
    accent: (i) => accentAt(i, visualTheme),
    tone: palette.light ? palette.sky[2] : palette.sky[1],
    cardTheme: (scene as any)?.cardTheme || 'dark',
    fontScale: scene.customFontSize ? scene.customFontSize / 30 : 1,
    cardScale: scene.cardScale || 1,
    cardWidth: scene.cardWidth,
  };

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 40 }}>
      {timed
        .filter((t) => !OVERLAY_KINDS.includes(t.block.kind))
        .map((t) => {
          const rect = rects.get(t.block.id);
          return rect ? <SlottedBlock key={t.block.id} t={t} rect={rect} ctx={ctx} /> : null;
        })}
      {timed
        .filter((t) => OVERLAY_KINDS.includes(t.block.kind))
        .map((t) => (
          <Overlay key={t.block.id} t={t} rects={rects} ctx={ctx} />
        ))}
    </AbsoluteFill>
  );
};

export const LegoSceneProvider: React.FC<{
  scene?: SceneData;
  children: React.ReactNode;
}> = ({ scene, children }) => {
  const componentLayouts = scene?.componentLayouts ?? {};

  return (
    <LegoSceneContext.Provider value={{ scene, componentLayouts }}>
      <AbsoluteFill>
        {children}
        {scene?.type !== 'COMPOSED' && <ExtraLegoBlocksLayer scene={scene} />}
      </AbsoluteFill>
    </LegoSceneContext.Provider>
  );
};
