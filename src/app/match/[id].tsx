/** "New ride buddy" celebration after a mutual yes. `id` is the match id. */
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Overlay } from '@/components/Overlay';
import { Avatar, Button, T } from '@/components/ui';
import { close } from '@/lib/nav';
import { useData } from '@/store/useApp';
import { colors, shadow } from '@/theme';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { match, users, me, hubs } = useData((s) => ({ match: s.matches.find((m) => m.id === id), users: s.users, me: s.me, hubs: s.hubs }));
  const other = match ? users[match.otherId] : undefined;
  if (!match || !other) return null;
  const first = other.name.split(' ')[0];
  const hub = hubs.find((h) => h.id === (match.resortId ?? other.homeResortId));
  return (
    <Overlay>
      <View style={styles.card}>
        <View style={styles.two}>
          <Avatar src={users[me].avatar} name={users[me].name} size={84} ring={colors.surface} style={{ borderWidth: 4 }} />
          <Avatar src={other.avatar ?? other.photo} name={other.name} size={84} ring={colors.surface} style={{ borderWidth: 4, marginLeft: -18 }} />
        </View>
        <T w={800} size={11} color={colors.gold} style={{ letterSpacing: 1.5 }}>NEW RIDE BUDDY</T>
        <T w={800} size={22} style={{ textAlign: 'center', marginTop: 4 }}>You and {first} are riding together</T>
        <T size={13.5} color={colors.text} style={{ textAlign: 'center', marginTop: 8 }}>
          {match.context ?? 'You both swiped yes'}{hub ? `, and ${first} is usually at ${hub.name}` : ''}.
        </T>
        <View style={styles.btns}>
          <Button variant="secondary" label="Keep swiping" onPress={() => close()} style={{ flex: 1 }} />
          <Button label="Say hi" icon="msg" onPress={() => router.replace({ pathname: '/chat/[id]', params: { id: match.id } })} style={{ flex: 1 }} />
        </View>
      </View>
    </Overlay>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', backgroundColor: colors.surface, borderRadius: 26, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.line, ...shadow.float },
  two: { flexDirection: 'row', marginBottom: 14 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 20, alignSelf: 'stretch' },
});
