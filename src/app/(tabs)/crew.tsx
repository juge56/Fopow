/**
 * Crew tab: find people to ride with, dating-app style.
 * Swipe right (or tap the check) to ask to ride together, left to pass, star to
 * super-like. A swipe calls the database function swipe(); when the other rider has
 * already said yes it returns a match, and the match screen (/match/[id]) opens.
 * The row along the top is your crew (matches); tapping one opens the chat.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Platform, type GestureResponderEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_SPACE } from '@/components/Chrome';
import { Icon, type IconName } from '@/components/Icon';
import { RiderCard } from '@/components/RiderCard';
import { Avatar, Button, T } from '@/components/ui';
import { useApp, useData } from '@/store/useApp';
import { colors, shadow } from '@/theme';

const native = Platform.OS !== 'web';

function RoundButton({ icon, color, onPress, label, small }: { icon: IconName; color: string; onPress: () => void; label: string; small?: boolean }) {
  const s = small ? 52 : 64;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.round, { width: s, height: s, borderRadius: s / 2, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <Icon name={icon} size={small ? 22 : 28} color={color} strokeWidth={2.4} />
    </Pressable>
  );
}

export default function Crew() {
  const { riders, deckIndex, matches, users } = useData((s) => ({ riders: s.riders, deckIndex: s.deckIndex, matches: s.matches, users: s.users }));
  const crew = matches.filter((m) => users[m.otherId]);
  const { swipe, resetDeck } = useApp.getState();
  const [pos] = useState(() => new Animated.ValueXY());
  const busy = useRef(false);
  const top = riders[deckIndex];
  const next = riders[deckIndex + 1];
  // Size the card so the action buttons stay above the floating tab bar on any phone.
  const { height, width } = useWindowDimensions();
  const deckW = Math.min(width - 32, 560);
  const insets = useSafeAreaInsets();
  // Fill the space between the heading and the buttons: header 56, heading 46, buttons 82, tab bar 104.
  const deckH = Math.round(Math.min(720, Math.max(340, height - insets.top - insets.bottom - 288 - (crew.length ? 84 : 0))));

  const fling = (dir: 1 | -1, superLike = false) => {
    if (busy.current || !top) return;
    busy.current = true;
    if (native) Haptics.selectionAsync().catch(() => {});
    Animated.timing(pos, { toValue: { x: dir * 520, y: 40 }, duration: 260, useNativeDriver: native }).start(async () => {
      const matched = await swipe(dir > 0, superLike);
      pos.setValue({ x: 0, y: 0 });
      busy.current = false;
      if (matched) router.push({ pathname: '/match/[id]', params: { id: matched.id } });
    });
  };
  // Swipe gesture, using React Native's responder events directly. These are plain
  // event handlers, so they can read and update the touch-start ref safely.
  const touchStart = useRef({ x: 0, y: 0 });
  const delta = (e: GestureResponderEvent) => ({ dx: e.nativeEvent.pageX - touchStart.current.x, dy: e.nativeEvent.pageY - touchStart.current.y });
  const springBack = () => Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: native }).start();
  const swipeHandlers = {
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      return false; // only record the start point; let taps and vertical scrolls through
    },
    onMoveShouldSetResponder: (e: GestureResponderEvent) => {
      const { dx, dy } = delta(e);
      return Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy);
    },
    onResponderTerminationRequest: () => false,
    onResponderMove: (e: GestureResponderEvent) => {
      const { dx, dy } = delta(e);
      pos.setValue({ x: dx, y: dy * 0.2 });
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const { dx } = delta(e);
      if (Math.abs(dx) > 110) fling(dx > 0 ? 1 : -1);
      else springBack();
    },
    onResponderTerminate: springBack,
  };

  const rotate = pos.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-18deg', '0deg', '18deg'] });
  const yes = pos.x.interpolate({ inputRange: [0, 90], outputRange: [0, 1], extrapolate: 'clamp' });
  const no = pos.x.interpolate({ inputRange: [-90, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const behind = pos.x.interpolate({ inputRange: [-200, 0, 200], outputRange: [1, 0.95, 1], extrapolate: 'clamp' });

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }} scrollEnabled>
      <View style={[styles.head, { width: deckW }]}>
        <T display w={700} size={22}>Find a ride crew</T>
        <T size={12} color={colors.muted}>{Math.max(0, riders.length - deckIndex)} riders nearby</T>
      </View>

      {crew.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ width: deckW, alignSelf: 'center', flexGrow: 0 }} contentContainerStyle={styles.crewRow}>
          {crew.map((m) => {
            const u = users[m.otherId];
            return (
              <Pressable key={m.id} style={{ alignItems: 'center', gap: 4 }} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: m.id } })} accessibilityRole="button" accessibilityLabel={`Message ${u.name}`}>
                <Avatar src={u.avatar ?? u.photo} name={u.name} size={60} ring={colors.green} style={{ borderWidth: 3 }} />
                <T size={11} color={colors.muted}>{u.name.split(' ')[0]}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={[styles.deck, { height: deckH, width: deckW }]}>
        {top ? (
          <>
            {next && (
              <Animated.View style={[styles.card, { transform: [{ scale: behind }, { translateY: 10 }] }]}>
                <RiderCard rider={next} />
              </Animated.View>
            )}
            <Animated.View {...swipeHandlers} style={[styles.card, { transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }] }]}>
              <RiderCard rider={top} />
              <Animated.View style={[styles.stamp, styles.stampYes, { opacity: yes }]}><T w={900} size={26} color={colors.green}>RIDE</T></Animated.View>
              <Animated.View style={[styles.stamp, styles.stampNo, { opacity: no }]}><T w={900} size={26} color={colors.red}>PASS</T></Animated.View>
            </Animated.View>
          </>
        ) : (
          <View style={styles.empty}>
            <T w={700} size={18}>You’re all caught up</T>
            <T size={13} color={colors.muted} style={{ textAlign: 'center', marginVertical: 10 }}>No more riders near your resorts right now.</T>
            <Button label="Show them again" onPress={resetDeck} />
          </View>
        )}
      </View>

      {top && (
        <View style={styles.btns}>
          <RoundButton icon="x" color={colors.red} label="Pass" onPress={() => fling(-1)} />
          <RoundButton icon="star" color={colors.goldDeep} label="Super like" small onPress={() => fling(1, true)} />
          <RoundButton icon="check" color={colors.green} label="Ride together" onPress={() => fling(1)} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'center', marginTop: 16 },
  crewRow: { gap: 12, paddingTop: 12 },
  // Phone-shaped card even on tablets and desktop browsers, so photos aren't over-stretched.
  deck: { marginTop: 14, alignSelf: 'center' },
  card: { ...StyleSheet.absoluteFill, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.surfaceAlt, ...shadow.float },
  info: { position: 'absolute', left: 18, right: 18, bottom: 18 },
  where: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  stamp: { position: 'absolute', top: 26, borderWidth: 4, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 4 },
  stampYes: { left: 20, borderColor: colors.green, transform: [{ rotate: '-14deg' }] },
  stampNo: { right: 20, borderColor: colors.red, transform: [{ rotate: '14deg' }] },
  btns: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 22, marginTop: 18 },
  round: { backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, ...shadow.card },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 24, padding: 30, backgroundColor: colors.surface },
});
