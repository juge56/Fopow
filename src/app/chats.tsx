/**
 * Messages inbox, in the style of dating apps:
 *  - "New ski buddies": matches you haven't written to yet, with a Bumble-style
 *    "Your move" badge (they wrote first) or where you matched.
 *  - Conversations: last message preview, time, unread dot, and a Hinge-style
 *    "Your turn" pill when you owe a reply.
 */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Avatar, Button, T } from '@/components/ui';
import type { Match, Message } from '@/data/types';
import { firstName, timeAgo } from '@/lib/format';
import { useApp, useData } from '@/store/useApp';
import { colors, radius } from '@/theme';

const preview = (m: Message, mine: boolean) => {
  if (m.kind === 'story') return mine ? `You replied to their story: ${m.body}` : `Replied to your story: ${m.body}`;
  const text = m.kind === 'meetup' ? `📍 Meetup: ${m.payload?.place ?? 'a spot'}` : m.body;
  return mine ? `You: ${text}` : text;
};

export default function Chats() {
  const insets = useSafeAreaInsets();
  const { matches, messages, users, me, hubs } = useData((s) => ({ matches: s.matches, messages: s.messages, users: s.users, me: s.me, hubs: s.hubs }));
  const hubName = (id?: string) => hubs.find((h) => h.id === id)?.name;
  const guest = !!users[me]?.isGuest;

  const { buddies, convos } = useMemo(() => {
    const withLast = matches.map((m) => {
      const list = messages[m.id] ?? [];
      return { m, list, last: list[list.length - 1] as Message | undefined, sentByMe: list.some((x) => x.senderId === me) };
    });
    // Each chat shows once: swipe matches you haven't answered yet sit in "New ski buddies";
    // everything else with messages (including story replies) is a conversation.
    const isBuddy = (x: (typeof withLast)[number]) => !x.sentByMe && x.m.source !== 'story';
    return {
      buddies: withLast.filter(isBuddy),
      convos: withLast.filter((x) => x.last && !isBuddy(x)).sort((a, b) => b.last!.createdAt - a.last!.createdAt),
    };
  }, [matches, messages, me]);

  const open = (m: Match) => router.push({ pathname: '/chat/[id]', params: { id: m.id } });

  if (guest) {
    return (
      <View style={styles.empty}>
        <Icon name="msg" size={40} color={colors.accent} />
        <T w={800} size={19} style={{ marginTop: 12 }}>Chat with your crew</T>
        <T size={13.5} color={colors.muted} style={{ textAlign: 'center', marginVertical: 10 }}>
          Create a free account to message your ski buddies and reply to their stories.
        </T>
        <Button label="Create free account" onPress={() => useApp.getState().requireAccount('chat with riders')} />
      </View>
    );
  }

  if (!matches.length) {
    return (
      <View style={styles.empty}>
        <Icon name="msg" size={40} color={colors.accent} />
        <T w={800} size={19} style={{ marginTop: 12 }}>No ski buddies yet</T>
        <T size={13.5} color={colors.muted} style={{ textAlign: 'center', marginVertical: 10 }}>
          Swipe right on riders in Crew. When they say yes too, you can message each other here.
        </T>
        <Button label="Find a ride crew" icon="crew" onPress={() => router.navigate('/crew')} />
      </View>
    );
  }

  return (
    <FlatList
      data={convos}
      keyExtractor={(x) => x.m.id}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      ListHeaderComponent={
        <View>
          {buddies.length > 0 && (
            <>
              <T w={800} size={17} style={styles.h}>New ski buddies</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.buddies}>
                {buddies.map(({ m, last }) => {
                  const u = users[m.otherId];
                  if (!u) return null;
                  const theirMove = !!last;
                  return (
                    <Pressable key={m.id} style={styles.buddy} onPress={() => open(m)} accessibilityRole="button" accessibilityLabel={`Message ${u.name}`}>
                      <View>
                        <Avatar src={u.avatar} name={u.name} size={68} ring={theirMove ? colors.gold : colors.cta} style={{ borderWidth: 3 }} />
                        <View style={styles.online} />
                      </View>
                      <T w={700} size={12} numberOfLines={1}>{firstName(u.name)}</T>
                      <View style={[styles.badge, theirMove ? styles.badgeGold : styles.badgeBlue]}>
                        <T w={800} size={9} color={colors.onCta} numberOfLines={1}>
                          {theirMove ? 'YOUR MOVE' : hubName(m.resortId) ? `MATCHED · ${hubName(m.resortId)!.split(' ')[0].toUpperCase()}` : 'NEW MATCH'}
                        </T>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
          <T w={800} size={17} style={styles.h}>Conversations</T>
          {!convos.length && <T size={13} color={colors.muted} style={{ paddingHorizontal: 16 }}>Say hi to a new ski buddy, or reply to a story, to start a conversation.</T>}
        </View>
      }
      renderItem={({ item: { m, list, last } }) => {
        const u = users[m.otherId];
        if (!u || !last) return null;
        const unread = list.filter((x) => x.senderId !== me && !x.readAt).length;
        const yourTurn = last.senderId !== me;
        return (
          <Pressable style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]} onPress={() => open(m)} accessibilityRole="button" accessibilityLabel={`Conversation with ${u.name}`}>
            <Avatar src={u.avatar} name={u.name} size={54} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={styles.rowTop}>
                <T w={unread ? 800 : 700} size={15} numberOfLines={1} style={{ flexShrink: 1 }}>{u.name}</T>
                {hubName(m.resortId) && <View style={styles.resortTag}><T w={600} size={10} color={colors.accent} numberOfLines={1}>{hubName(m.resortId)}</T></View>}
                <T size={11.5} color={colors.muted} style={{ marginLeft: 'auto' }}>{timeAgo(last.createdAt)}</T>
              </View>
              <View style={styles.rowTop}>
                <T size={13} color={unread ? colors.ink : colors.muted} w={unread ? 600 : 500} numberOfLines={1} style={{ flex: 1 }}>{preview(last, last.senderId === me)}</T>
                {yourTurn && <View style={styles.turn}><T w={800} size={10} color={colors.onCta}>Your turn</T></View>}
                {unread > 0 && <View style={styles.dot} />}
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  h: { marginHorizontal: 16, marginTop: 18, marginBottom: 10 },
  buddies: { gap: 14, paddingHorizontal: 16 },
  buddy: { width: 84, alignItems: 'center', gap: 5 },
  online: { position: 'absolute', right: 3, bottom: 3, width: 15, height: 15, borderRadius: 8, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.bg },
  badge: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, maxWidth: 84 },
  badgeGold: { backgroundColor: colors.gold },
  badgeBlue: { backgroundColor: colors.cta },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resortTag: { backgroundColor: colors.blueSoft, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 1, maxWidth: 120 },
  turn: { backgroundColor: colors.gold, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.cta },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, paddingBottom: 120 },
});
