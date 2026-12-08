/**
 * Images come from two places: photos bundled with the app (referenced by a
 * short key such as "p_dave", which is what the seed data in Supabase uses) and
 * uploads in Supabase Storage (full https URLs). `img()` resolves either.
 */
import type { Media } from '@/data/types';

export const images = {
  a_bill: require('../../assets/images/a_bill.jpg'),
  a_bob: require('../../assets/images/a_bob.jpg'),
  a_dave: require('../../assets/images/a_dave.jpg'),
  a_derrick: require('../../assets/images/a_derrick.jpg'),
  a_gina: require('../../assets/images/a_gina.jpg'),
  a_guy: require('../../assets/images/a_guy.jpg'),
  cover: require('../../assets/images/cover.jpg'),
  flag: require('../../assets/images/flag.png'),
  g1: require('../../assets/images/g1.jpg'),
  g2: require('../../assets/images/g2.jpg'),
  g3: require('../../assets/images/g3.jpg'),
  g4: require('../../assets/images/g4.jpg'),
  n_winter: require('../../assets/images/n_winter.jpg'),
  p_bill: require('../../assets/images/p_bill.jpg'),
  p_dave: require('../../assets/images/p_dave.jpg'),
  p_derrick: require('../../assets/images/p_derrick.jpg'),
  p_gina: require('../../assets/images/p_gina.jpg'),
  r_copper: require('../../assets/images/r_copper.jpg'),
  r_taos: require('../../assets/images/r_taos.jpg'),
  r_valle: require('../../assets/images/r_valle.jpg'),
  shack: require('../../assets/images/shack.jpg'),
  track: require('../../assets/images/track.jpg'),
  // first frames of the sample videos, shown until they play
  v_gina_poster: require('../../assets/images/v_gina_poster.jpg'),
  v_clip2_poster: require('../../assets/images/v_clip2_poster.jpg'),
} as const;

/** A bundled image key or a remote URL. */
export type ImageRef = string;
/** Kept for older call sites; any ImageRef is accepted. */
export type ImageKey = ImageRef;

const isBundled = (ref: string): ref is keyof typeof images => Object.prototype.hasOwnProperty.call(images, ref);

/** Image source for a bundled key or URL; falls back to a neutral mountain photo. */
export function img(ref?: ImageRef | null) {
  if (!ref) return images.cover;
  if (isBundled(ref)) return images[ref];
  return { uri: ref };
}

/** Sample videos shipped with the app; seed posts store these keys in posts.video. */
export const videos = {
  v_gina: require('../../assets/videos/gina-clip.mp4'),
  v_clip2: require('../../assets/videos/clip2.mp4'),
};
/** Video source for a bundled key, or the URL of an uploaded video. */
export function videoSource(ref: string): number | string {
  return Object.prototype.hasOwnProperty.call(videos, ref) ? videos[ref as keyof typeof videos] : ref;
}

export const mediaSource = (m: Media) => (m.kind === 'asset' ? img(m.key) : { uri: m.uri });
