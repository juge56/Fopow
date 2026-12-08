/**
 * A badge medal: gold, silver or bronze when earned, grey with a lock when not.
 */
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Badge } from '@/data/types';
import { colors } from '@/theme';
import { iconPaths, type IconName } from './Icon';

const tiers = {
  gold: ['#ffe9a6', '#f5b61a', '#a86f00'],
  silver: ['#f6f8fb', '#aab4c3', '#657287'],
  bronze: ['#f0c69c', '#b8733a', '#733f12'],
} as const;

/** Circular badge medal. Locked badges render grey with a padlock. */
export function Medal({ badge, size = 64 }: { badge: Badge; size?: number }) {
  const earned = !!badge.earnedAt;
  const id = `m-${badge.id}-${size}`;
  const [a, b, c] = tiers[badge.tier];
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${badge.name} badge${earned ? '' : ', locked'}`}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} /><Stop offset="0.5" stopColor={b} /><Stop offset="1" stopColor={c} />
          </LinearGradient>
        </Defs>
        <Circle cx="32" cy="32" r="31" fill={earned ? `url(#${id})` : colors.surfaceAlt} stroke={earned ? 'rgba(0,0,0,0.12)' : colors.line} strokeWidth="1.5" />
        <Circle cx="32" cy="32" r="25" fill="none" stroke={earned ? 'rgba(255,255,255,0.45)' : 'transparent'} strokeWidth="1.5" />
        <Path d={iconPaths[badge.icon as IconName] ?? iconPaths.star} transform="translate(17 17) scale(1.25)" fill="none"
          stroke={earned ? 'rgba(18,24,38,0.82)' : colors.faint} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      {!earned && (
        <View style={{ position: 'absolute', right: -2, bottom: -2, width: size * 0.34, height: size * 0.34, borderRadius: size, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line }}>
          <Svg width={size * 0.18} height={size * 0.18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <Path d={iconPaths.lock} />
          </Svg>
        </View>
      )}
    </View>
  );
}
