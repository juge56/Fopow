/** App chrome in the FoPOW 2 style: glassy navy header with the mountain logo, floating tab bar, toast. */
import type { BottomTabBarProps } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { unreadCount, useApp, useData } from '@/store/useApp';
import { colors, fonts, shadow } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Avatar, T } from './ui';

export const HEADER_H = 58;

/** The FoPOW mark: a blue peak with a snowy top and a gold sun. */
export function Emblem({ size = 26 }: { size?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 26 26">
        <Path d="M2 21L10 7l4 7 2.5-4L24 21z" fill={colors.accent} />
        <Path d="M10 7l2.6 4.5-2.6 1.7-2.3-1.5z" fill="#fff" />
        <Circle cx={20} cy={5} r={2.2} fill={colors.gold} />
      </Svg>
    </View>
  );
}

export function Wordmark({ color = colors.ink, size = 19, emblem = true }: { color?: string; size?: number; emblem?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {emblem && <Emblem size={size * 1.35} />}
      <Text accessibilityRole="header" accessibilityLabel="FoPOW" style={{ fontFamily: fonts[900], fontSize: size, letterSpacing: 3, color }}>
        F<Text style={{ fontSize: size * 0.74 }}>O</Text>POW
      </Text>
    </View>
  );
}

function CountBadge({ n, border = colors.bg }: { n: number; border?: string }) {
  if (!n) return null;
  return (
    <View style={[styles.count, { borderColor: border }]}>
      <T w={800} size={9.5} color={colors.white}>{n > 9 ? '9+' : n}</T>
    </View>
  );
}

export function BrandHeader() {
  const insets = useSafeAreaInsets();
  const unread = useApp(unreadCount);
  return (
    <View style={[styles.header, { paddingTop: insets.top, height: HEADER_H + insets.top }]}>
      <View style={{ flex: 1 }}><Wordmark /></View>
      <Pressable onPress={() => router.push('/composer')} hitSlop={6} style={styles.hBtn} accessibilityLabel="New post" accessibilityRole="button">
        <Icon name="plus" color={colors.ink} strokeWidth={2.2} />
      </Pressable>
      <Pressable onPress={() => router.push('/chats')} hitSlop={6} style={styles.hBtn} accessibilityLabel={unread ? `Messages, ${unread} unread` : 'Messages'} accessibilityRole="button">
        <Icon name="msg" color={colors.ink} />
        <CountBadge n={unread} />
      </Pressable>
    </View>
  );
}

const TAB_ICONS: Record<string, IconName | 'avatar'> = { index: 'home', crew: 'crew', chats: 'msg', hubs: 'hubs', challenges: 'trophy', map: 'map', profile: 'avatar' };

export function TabBar({ state, descriptors, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const meUser = useData((s) => s.users[s.me]);
  const unread = useApp(unreadCount);
  return (
    <View pointerEvents="box-none" style={[styles.navWrap, { bottom: Math.max(insets.bottom, 12) + 2 }]}>
      <View style={styles.nav}>
        {state.routes.map((route, i) => {
          const opts = descriptors[route.key].options as { title?: string; href?: unknown };
          if (opts.href === null) return null; // hidden routes such as Challenges
          const focused = state.index === i;
          const label = opts.title ?? route.name;
          const icon = TAB_ICONS[route.name];
          const onPress = () => { if (!focused) navigateToTab(route.key); };
          return (
            <Pressable key={route.key} onPress={onPress} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: focused }}
              accessibilityLabel={route.name === 'chats' && unread ? `${label}, ${unread} unread` : label}>
              <View>
                {icon === 'avatar' ? (
                  <Avatar src={meUser?.avatar} name={meUser?.name} size={24} ring={focused ? colors.accent : 'transparent'} />
                ) : (
                  <Icon name={icon} size={23} color={focused ? colors.accent : colors.muted} strokeWidth={focused ? 2.2 : 1.8} />
                )}
                {route.name === 'chats' && <CountBadge n={unread} border={colors.primary} />}
              </View>
              <T w={600} size={10} numberOfLines={1} color={focused ? colors.ink : colors.muted}>{label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const TAB_BAR_SPACE = 104;

export function Toast() {
  const toast = useApp((s) => s.toast);
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!toast) return;
    opacity.setValue(0);
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: Platform.OS !== 'web' }),
      Animated.delay(2200),
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [toast, opacity]);
  if (!toast) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.toast, { top: insets.top + 12, opacity }]} accessibilityLiveRegion="polite">
      <T w={600} size={13} color={colors.bg} style={{ textAlign: 'center' }}>{toast.text}</T>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 16, paddingRight: 10, backgroundColor: 'rgba(13,22,38,0.94)', borderBottomWidth: 1, borderBottomColor: colors.line, zIndex: 5 },
  hBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -5, right: -8, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.red, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  navWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  nav: { width: '93%', maxWidth: 430, flexDirection: 'row', backgroundColor: 'rgba(28,45,73,0.96)', borderRadius: 22, borderWidth: 1, borderColor: colors.line, paddingVertical: 8, paddingHorizontal: 4, ...shadow.float },
  tab: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 4 },
  toast: { position: 'absolute', alignSelf: 'center', maxWidth: '88%', backgroundColor: colors.white, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, zIndex: 100, ...shadow.float },
});
