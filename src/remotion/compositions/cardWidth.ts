import type { SceneBase } from '../../types/stem';

const widths = {
  narrow: {
    compact: 'max-w-3xl',
    standard: 'max-w-5xl',
    wide: 'max-w-6xl',
    full: 'max-w-7xl',
  },
  medium: {
    compact: 'max-w-4xl',
    standard: 'max-w-5xl',
    wide: 'max-w-6xl',
    full: 'max-w-7xl',
  },
  broad: {
    compact: 'max-w-4xl',
    standard: 'max-w-6xl',
    wide: 'max-w-7xl',
    full: 'w-full px-2',
  },
};

export function cardWidthClass(profile: keyof typeof widths, width: SceneBase['cardWidth']) {
  const classes = widths[profile];
  switch (width) {
    case 'compact':
    case 'wide':
    case 'full':
      return classes[width];
    default:
      return classes.standard;
  }
}
