import type { FC } from 'react';
import type { AssetId } from './plan';
import { Arrow, Callout, GlowBody, KineticNumber, Label, Mascot } from './assets/general';
import type { AssetProps } from './assets/general';
import { ForceVector, OrbitPath, Pendulum, Lens, Wave } from './assets/physics';
import { Atom, Molecule, Flask, ElementTile } from './assets/chemistry';

/** Shared by video rendering and the asset browser; new registry IDs must have a renderer. */
export const DIRECTOR_ASSET_COMPONENTS: Record<AssetId, FC<AssetProps>> = {
  glow_body: GlowBody, mascot: Mascot, callout: Callout, arrow: Arrow, label: Label,
  kinetic_number: KineticNumber, force_vector: ForceVector, orbit_path: OrbitPath,
  pendulum: Pendulum, lens: Lens, wave: Wave, atom: Atom, molecule: Molecule,
  flask: Flask, element_tile: ElementTile,
};
