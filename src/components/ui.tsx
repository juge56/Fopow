/** Shared building blocks: text, buttons, chips, cards, avatars, bars. */
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { colors, displayFont, fonts, radius, shadow, type Weight } from '@/theme';
import { img, type ImageRef } from '@/lib/images';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from './Icon';

/** App text. `display` switches to the slab serif used for headings and names. */
export function T({ w = 500, size = 14, color = colors.ink, display, style, ...rest }: TextProps & { w?: Weight; size?: number; color?: string; display?: boolean }) {
  const font = display ? { fontFamily: displayFont(w), letterSpacing: 0 } : { fontFamily: fonts[w], letterSpacing: -0.2 };
  return <Text {...rest} style={[{ fontSize: size, color }, font, style]} />;
}

const AV_COLORS = ['#5aa2ff', '#34d399', '#f8c83e', '#ff8a5b', '#b38cff', '#4dd4e6', '#ff5468'];

/** Round profile photo. Riders without a photo get their initials on a color picked from their name. */
export function Avatar({ src, name, size = 36, ring, style }: { src?: ImageRef; name?: string; size?: number; ring?: string; style?: StyleProp<ViewStyle> }) {
  const box = [{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' as const, backgroundColor: colors.surfaceAlt },
    ring ? { borderWidth: 2, borderColor: ring } : null, style];
  if (!src && name) {
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return (
      <View style={[box, { backgroundColor: AV_COLORS[Math.abs(h) % AV_COLORS.length], alignItems: 'center', justifyContent: 'center' }]} accessibilityLabel={name}>
        <T w={800} size={Math.max(9, size * 0.38)} color={colors.onCta} style={{ letterSpacing: 0 }}>{initials}</T>
      </View>
    );
  }
  return (
    <View style={box}>
      <Image source={img(src)} style={{ width: '100%', height: '100%' }} contentFit="cover" />
    </View>
  );
}


type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({ label, icon, onPress, variant = 'primary', small, disabled, style, accessibilityLabel }: {
  label: string; icon?: IconName; onPress?: () => void; variant?: Variant; small?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const bg = { primary: colors.cta, secondary: colors.surfaceAlt, ghost: 'transparent', danger: colors.red }[variant];
  const fg = variant === 'primary' ? colors.onCta : variant === 'danger' ? colors.white : colors.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.btn, small && styles.btnSm, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.line }, style]}>
      {icon && <Icon name={icon} size={small ? 15 : 18} color={fg} strokeWidth={2.2} />}
      <T w={700} size={small ? 12.5 : 14} color={fg}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, icon, active, onPress }: { label: string; icon?: IconName; active?: boolean; onPress?: () => void }) {
  const fg = active ? colors.onCta : colors.text;
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={[styles.chip, active && { backgroundColor: colors.cta, borderColor: colors.cta }]}>
      {icon && <Icon name={icon} size={13} color={fg} />}
      <T w={600} size={12} color={fg}>{label}</T>
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: PressableProps['onPress'] }) {
  if (onPress) {
    return <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, style]}>{children}</Pressable>;
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionHeader({ title, action, onAction, style }: { title: string; action?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <T display w={700} size={20}>{title}</T>
      {action && (
        <Pressable onPress={onAction} hitSlop={8} style={styles.link} accessibilityRole="button">
          <T w={600} size={13} color={colors.accent}>{action}</T>
          <Icon name="chev" size={15} color={colors.accent} strokeWidth={2.2} />
        </Pressable>
      )}
    </View>
  );
}

export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: [K, string][]; onChange: (k: K) => void }) {
  return (
    <View style={styles.seg}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[styles.segBtn, value === k && styles.segOn]} accessibilityRole="tab" accessibilityState={{ selected: value === k }}>
          <T w={value === k ? 700 : 600} size={13} color={value === k ? colors.ink : colors.muted}>{label}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function ProgressBar({ value, gold, style }: { value: number; gold?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bar, style]}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: gold ? colors.goldDeep : colors.accent }} />
    </View>
  );
}

export function Pill({ children, dark, style }: { children: ReactNode; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.pill, dark && { backgroundColor: 'rgba(255,255,255,0.18)' }, style]}>{children}</View>;
}

export function Stat({ label, value, unit }: { label: string; value: string | number; unit?: string }) {
  return (
    <Card style={styles.tile}>
      <T w={600} size={11} color={colors.muted} style={styles.caps}>{label}</T>
      <Text>
        <T w={800} size={24}>{value}</T>
        {unit ? <T w={600} size={13} color={colors.muted}>{' ' + unit}</T> : null}
      </Text>
    </Card>
  );
}

/** Bottom-weighted dark gradient over photos so white text stays readable. */
export function Scrim({ from = 0.35, strength = 0.92 }: { from?: number; strength?: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={from} stopColor="#0f1626" stopOpacity={0} />
          <Stop offset="1" stopColor="#0f1626" stopOpacity={strength} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#scrim)" />
    </Svg>
  );
}

export const textStyles = StyleSheet.create({
  caps: { textTransform: 'uppercase', letterSpacing: 0.6 } as TextStyle,
});

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.md },
  btnSm: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12, alignSelf: 'flex-start' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, ...shadow.card },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 10, marginHorizontal: 16 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seg: { flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 3, marginHorizontal: 16, marginTop: 14 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9 },
  segOn: { backgroundColor: colors.surfaceAlt },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 11 },
  tile: { flex: 1, padding: 14, gap: 2 },
  caps: { textTransform: 'uppercase', letterSpacing: 0.6 },
});
