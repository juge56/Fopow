/**
 * Vintage Swiss poster-style illustration: layered peaks with snow caps, a pine
 * ridge and a timber chalet with red shutters. Pure SVG, so it stays crisp at
 * any size. Used on the welcome screen.
 */
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';
import { colors } from '@/theme';

const pine = (x: number, y: number, s = 1) => (
  <G key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
    <Rect x={-1.5} y={0} width={3} height={6} fill="#0d1626" />
    <Path d="M0 -30 L9 -14 H5 L12 -4 H6 L14 4 H-14 L-6 -4 H-12 L-5 -14 H-9 Z" fill="#16304a" />
    <Path d="M0 -30 L4 -23 L0 -21 L-4 -23 Z" fill="#eef2f8" opacity={0.85} />
  </G>
);

export function AlpineScene({ style, height = 260 }: { style?: StyleProp<ViewStyle>; height?: number }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" style={style}
      accessibilityLabel="Illustration of snowy alpine peaks, pine trees and a wooden chalet">
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0d1626" />
          <Stop offset="0.75" stopColor="#2a3f63" />
        </LinearGradient>
        <LinearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#eef2f8" />
          <Stop offset="1" stopColor="#c9d6e8" />
        </LinearGradient>
      </Defs>

      <Rect width="400" height="260" fill="url(#sky)" />
      <Circle cx={312} cy={64} r={26} fill="#f8c83e" />
      <Circle cx={312} cy={64} r={36} fill="#f8c83e" opacity={0.18} />

      {/* far range */}
      <Path d="M-10 170 L40 110 L70 130 L120 62 L165 120 L200 92 L250 140 L290 98 L340 140 L410 105 V260 H-10 Z" fill="#3b5277" />
      <Path d="M120 62 L135 82 L126 80 L118 88 L110 79 L104 84 Z M290 98 L302 112 L294 111 L287 117 L281 110 Z" fill="#eef2f8" />

      {/* main peak */}
      <Path d="M-10 200 L60 140 L95 160 L175 48 L230 128 L262 110 L330 168 L410 140 V260 H-10 Z" fill="#2a3f63" />
      <Path d="M175 48 L200 84 L188 80 L178 92 L168 81 L156 90 L150 84 Z M262 110 L278 124 L268 123 L260 130 L252 122 Z" fill="#eef2f8" />

      {/* pine ridge */}
      <Path d="M-10 222 C60 190 120 200 180 196 C250 192 320 180 410 196 V260 H-10 Z" fill="#1f4466" />
      {[18, 40, 300, 326, 352, 380].map((x, i) => pine(x, 206 - (i % 2) * 6, 0.9 + (i % 3) * 0.12))}

      {/* chalet */}
      <G transform="translate(190 168)">
        <Rect x={-58} y={30} width={116} height={52} fill="#2a3f63" />
        {[0, 1, 2, 3, 4, 5].map((i) => <Rect key={i} x={-58} y={30 + i * 9} width={116} height={1.2} fill="#24395c" />)}
        <Path d="M-78 34 L0 -10 L78 34 L70 38 L0 0 L-70 38 Z" fill="#1c2d49" />
        <Path d="M-70 38 L0 0 L70 38" fill="none" stroke="#eef2f8" strokeWidth={2.2} />
        {/* scalloped balcony */}
        <Rect x={-50} y={52} width={100} height={4} fill="#1c2d49" />
        {Array.from({ length: 10 }, (_, i) => <Path key={i} d={`M${-50 + i * 10} 56 a5 5 0 0 0 10 0 Z`} fill="#1c2d49" />)}
        {/* windows with red shutters */}
        {[-30, 18].map((x) => (
          <G key={x}>
            <Rect x={x - 6} y={36} width={6} height={13} fill={colors.red} />
            <Rect x={x} y={36} width={12} height={13} fill="#f6d28a" />
            <Rect x={x + 12} y={36} width={6} height={13} fill={colors.red} />
            <Path d={`M${x + 6} 36 V49 M${x} 42.5 H${x + 12}`} stroke="#1c2d49" strokeWidth={1.2} />
          </G>
        ))}
        <Rect x={-7} y={62} width={14} height={20} rx={1} fill="#1c2d49" />
        <Circle cx={0} cy={18} r={6} fill="#f6d28a" stroke="#1c2d49" strokeWidth={1.5} />
        {/* chimney and smoke */}
        <Rect x={34} y={-2} width={9} height={16} fill="#24395c" />
        <Path d="M38 -6 C30 -14 46 -20 38 -28 C32 -34 44 -40 40 -46" fill="none" stroke="#eef2f8" strokeWidth={3} strokeLinecap="round" opacity={0.75} />
      </G>
      {[120, 142, 248, 268].map((x, i) => pine(x, 250, 1.1 + (i % 2) * 0.2))}

      {/* foreground snow */}
      <Path d="M-10 248 C80 232 150 252 220 246 C290 240 340 232 410 242 V260 H-10 Z" fill="url(#snow)" />
    </Svg>
  );
}
