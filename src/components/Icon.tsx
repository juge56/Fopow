import Svg, { Path } from 'react-native-svg';
import { colors } from '@/theme';

/** Line icons on a 24px grid. */
export const iconPaths = {
  home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  crew: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20a7 7 0 0114 0M16 4.5a3.5 3.5 0 010 6.5M18 14.5a6 6 0 014 5.5',
  hubs: 'M3 20l6-12 4 7 2-3 6 8z',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  heart: 'M12 21s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 6-8 11-8 11z',
  msg: 'M21 12a8 8 0 01-11.5 7.2L4 20l1-4.5A8 8 0 1121 12z',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  play: 'M8 5v14l11-7z',
  logout: 'M15 4h4a1 1 0 011 1v14a1 1 0 01-1 1h-4M10 17l5-5-5-5M15 12H3',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  pin: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  chev: 'M9 6l6 6-6 6',
  back: 'M15 6l-6 6 6 6',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  check: 'M5 12l5 5 9-10',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  car: 'M5 16l1.5-6h11L19 16M4 16h16v3H4zM7 19v1M17 19v1',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  snow: 'M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 4l3 2 3-2M9 20l3-2 3 2',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  cloud: 'M7 18a4.5 4.5 0 01-.5-9A6 6 0 0118 8.5 4.5 4.5 0 0117.5 18z',
  trophy: 'M8 4h8v6a4 4 0 01-8 0zM8 6H4c0 3 1.5 5 4 5M16 6h4c0 3-1.5 5-4 5M12 14v4M8 20h8',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  rec: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 15a3 3 0 100-6 3 3 0 000 6z',
  ski: 'M14 4.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM12 7l-4 5 5 2-2 5M3 18l18 3.5M8 8l5-1 3 4',
  goggles: 'M3 10a4 4 0 014-4h10a4 4 0 014 4v2a4 4 0 01-4 4h-2l-2-2h-2l-2 2H7a4 4 0 01-4-4z',
  wing: 'M4 18c6 0 14-4 16-13-3 3-6 4-9 4 2 1 3 1 4 1-2 2-5 3-8 3 1 1 3 1 4 1-2 2-4 3-7 4z',
  gondola: 'M3 4l18-2M12 3v4M6 7h12a2 2 0 012 2v8a3 3 0 01-3 3H7a3 3 0 01-3-3V9a2 2 0 012-2zM4 13h16M12 7v6',
  updown: 'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4M5 12h14',
  park: 'M3 17h18M6 17v3M18 17v3M5 12l14-5M8 11v6M16 8v9',
  shack: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
  summit: 'M3 20l6-11 4 6 2-3 6 8zM9 9V4l4 2-4 2',
  speed: 'M4 16a8 8 0 1116 0M12 16l4-6M3 20h18',
  chair: 'M4 4l16-2M12 3v6M7 9h10v6H7zM7 15v4M17 15v4M5 19h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  thermo: 'M10 4a2 2 0 014 0v10a4 4 0 11-4 0z',
  target: 'M12 19a7 7 0 100-14 7 7 0 000 14zM12 2v4M12 18v4M2 12h4M18 12h4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
} as const;

export type IconName = keyof typeof iconPaths;

export function Icon({ name, size = 22, color = colors.ink, strokeWidth = 1.8, fill = 'none' }: {
  name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={iconPaths[name]} />
    </Svg>
  );
}
