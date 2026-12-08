/**
 * One-to-one chat with a ski buddy. Messages arrive live (Supabase Realtime).
 * Double-tap a message to heart it, long-press for more reactions. Icebreakers
 * and a meetup-spot card sit above the keyboard.
 */
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Icon } from '@/components/Icon';
import { Avatar, Button, Chip, T } from '@/components/ui';
import type { Message, MeetupPayload } from '@/data/types';
import { firstName } from '@/lib/format';
import { img } from '@/lib/images';
import { close } from '@/lib/nav';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius } from '@/theme';

const NO_MESSAGES: Message[] = [];
const ICEBREAKERS = ['First chair tomorrow?', 'What runs are you hitting?', 'Down for a carpool?', 'Powder day plan?', 'Where’s your go-to lunch spot?'];
const REACTIONS = ['❤️', '🔥', '🤙', '😂', '⛷️', '👍'];
const WHEN = ['Tomorrow · 8:30 AM', 'Tomorrow · 11:30 AM', 'Saturday · first chair', 'Sunday · 10:00 AM'];

const clock = (t: number) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const dayLabel = (t: number) => {
  const d = new Date(t), now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { match, list, users, me, hubs, stories } = useData((s) => ({
    match: s.matches.find((m) => m.id === id), list: s.messages[id] ?? NO_MESSAGES, users: s.users, me: s.me, hubs: s.hubs, stories: s.stories,
  }));
  const { sendMessage, react, markRead, setMapResort } = useApp.getState();
  const [draft, setDraft] = useState('');
  const [showIce, setShowIce] = useState(true);
  const [picker, setPicker] = useState<Message | null>(null);
  const [meetup, setMeetup] = useState(false);
  // A fresh key each time the sheet opens resets its choices.
  const [meetupKey, setMeetupKey] = useState(0);
  const listRef = useRef<FlatList<Message>>(null);
  const lastTap = useRef<{ id: string; t: number }>({ id: '', t: 0 });

  const other = match ? users[match.otherId] : undefined;
  const resort = hubs.find((h) => h.id === (match?.resortId ?? other?.homeResortId));

  // Mark their messages read whenever new ones show up while you're here.
  const theirUnread = list.filter((m) => m.senderId !== me && !m.readAt).length;
  useEffect(() => { if (match && theirUnread) markRead(match.id); }, [match, theirUnread, markRead]);
  useEffect(() => { setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60); }, [list.length]);

  const lastMine = useMemo(() => [...list].reverse().find((m) => m.senderId === me), [list, me]);

  if (!match || !other) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <T size={15} style={{ marginBottom: 14 }}>This chat isn’t available.</T>
        <Button label="Back to messages" onPress={() => close()} />
      </View>
    );
  }

  const send = (body: string) => {
    const v = body.trim();
    if (!v) return;
    sendMessage(match.id, { body: v });
    setDraft('');
  };
  const onBubblePress = (m: Message, now: number) => {
    if (lastTap.current.id === m.id && now - lastTap.current.t < 320) {
      react(m.id, match.id, m.reactions[me] === '❤️' ? null : '❤️');
      lastTap.current = { id: '', t: 0 };
    } else lastTap.current = { id: m.id, t: now };
  };

  const status = other.status ?? (resort ? `Home mountain: ${resort.name}` : other.home ?? '');

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.head, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => close()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back" style={styles.hBtn}>
          <Icon name="back" size={24} color={colors.ink} />
        </Pressable>
        <Avatar src={other.avatar} name={other.name} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={800} size={16} numberOfLines={1}>{other.name}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={styles.live} />
            <T size={11.5} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>{status}</T>
          </View>
        </View>
        <Button small variant="secondary" label="View card" onPress={() => router.push({ pathname: '/rider/[id]', params: { id: other.id } })} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          data={list}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 14, paddingBottom: 8, gap: 4 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={styles.context}>
              <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 8 }}>
                <Avatar src={users[me].avatar} name={users[me].name} size={44} ring={colors.bg} style={{ borderWidth: 3 }} />
                <Avatar src={other.avatar} name={other.name} size={44} ring={colors.bg} style={{ borderWidth: 3, marginLeft: -12 }} />
              </View>
              <T w={800} size={11} color={colors.gold} style={{ letterSpacing: 1.2, textAlign: 'center' }}>
                {match.source === 'story' ? 'STARTED WITH A STORY REPLY' : 'YOU MATCHED'} {dayLabel(match.createdAt).toUpperCase()}
              </T>
              <T w={600} size={13.5} style={{ textAlign: 'center', marginTop: 4 }}>
                {match.source === 'story' ? 'Keep the conversation going' : match.context ?? 'You both swiped yes'}{resort ? ` · ${firstName(other.name)} rides ${resort.name}` : ''}
              </T>
            </View>
          }
          renderItem={({ item: m, index }) => {
            const mine = m.senderId === me;
            const prev = list[index - 1];
            const newDay = !prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt);
            const gap = !prev || m.createdAt - prev.createdAt > 15 * 60000 || prev.senderId !== m.senderId;
            const reactions = Object.values(m.reactions);
            return (
              <View>
                {newDay && <T size={11} color={colors.muted} style={{ textAlign: 'center', marginVertical: 10 }}>{dayLabel(m.createdAt)}</T>}
                <View style={[styles.line, mine ? styles.mineLine : null, gap && { marginTop: 8 }]}>
                  <Pressable onPress={(e) => onBubblePress(m, e.nativeEvent.timestamp)} onLongPress={() => setPicker(m)} delayLongPress={300}
                    accessibilityRole="button" accessibilityHint="Double tap to heart, long press for reactions">
                    {m.kind === 'story' && m.story ? (
                      <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: 4 }}>
                        <T size={11} color={colors.muted}>{mine ? `You replied to ${firstName(other.name)}’s story` : 'Replied to your story'}</T>
                        <Pressable disabled={!stories.some((x) => x.id === m.story!.storyId)} onPress={() => router.push({ pathname: '/story/[id]', params: { id: m.story!.storyId } })}
                          accessibilityRole="button" accessibilityLabel="Open the story" style={styles.storyThumb}>
                          <Image source={img(m.story.image)} style={StyleSheet.absoluteFill} contentFit="cover" />
                          {!!m.story.caption && <View style={styles.storyCap}><T w={700} size={10} color={colors.white} numberOfLines={2}>{m.story.caption}</T></View>}
                        </Pressable>
                        <View style={[styles.bubble, mine ? styles.mine : styles.theirs, m.id.startsWith('tmp-') && { opacity: 0.6 }]}>
                          <T size={m.body === '❤️' ? 28 : 14.5} color={mine ? colors.onCta : colors.ink} w={500}>{m.body}</T>
                        </View>
                      </View>
                    ) : m.kind === 'meetup' && m.payload ? (
                      <MeetupCard p={m.payload} mine={mine} onOpenMap={() => {
                        if (m.payload?.resortId) setMapResort(m.payload.resortId);
                        router.navigate('/map');
                      }} />
                    ) : (
                      <View style={[styles.bubble, mine ? styles.mine : styles.theirs, m.id.startsWith('tmp-') && { opacity: 0.6 }]}>
                        <T size={14.5} color={mine ? colors.onCta : colors.ink} w={500}>{m.body}</T>
                      </View>
                    )}
                    {reactions.length > 0 && (
                      <View style={[styles.reacts, mine ? { left: -6 } : { right: -6 }]}>
                        <T size={12}>{reactions.join('')}</T>
                      </View>
                    )}
                  </Pressable>
                </View>
                {gap && <T size={10} color={colors.faint} style={[styles.time, mine && { textAlign: 'right' }]}>{clock(m.createdAt)}</T>}
                {lastMine?.id === m.id && (
                  <T w={600} size={10.5} color={m.readAt ? colors.accent : colors.muted} style={{ textAlign: 'right', marginTop: 2, marginRight: 4 }}>
                    {m.id.startsWith('tmp-') ? 'Sending…' : m.readAt ? 'Read' : 'Sent'}
                  </T>
                )}
              </View>
            );
          }}
        />

        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <View style={styles.iceHead}>
            <Pressable onPress={() => setShowIce((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityRole="button">
              <T w={700} size={11} color={colors.muted}>ICEBREAKERS</T>
              <View style={{ transform: [{ rotate: showIce ? '90deg' : '0deg' }] }}><Icon name="chev" size={13} color={colors.muted} /></View>
            </Pressable>
            <Pressable onPress={() => { setMeetupKey((k) => k + 1); setMeetup(true); }} style={styles.meetBtn} accessibilityRole="button" accessibilityLabel="Share a meetup spot">
              <Icon name="pin" size={14} color={colors.onCta} /><T w={800} size={11.5} color={colors.onCta}>Meetup spot</T>
            </Pressable>
          </View>
          {showIce && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
              {ICEBREAKERS.map((t) => <Chip key={t} label={t} onPress={() => send(t)} />)}
            </ScrollView>
          )}
          <View style={styles.inputRow}>
            <TextInput value={draft} onChangeText={setDraft} placeholder={`Message ${firstName(other.name)}`} placeholderTextColor={colors.muted}
              style={styles.input} multiline maxLength={1000} accessibilityLabel="Message"
              onSubmitEditing={() => send(draft)} blurOnSubmit={false} submitBehavior="submit" returnKeyType="send" />
            <Pressable onPress={() => send(draft)} disabled={!draft.trim()} style={[styles.send, !draft.trim() && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Send">
              <Icon name="send" size={20} color={colors.onCta} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!picker} transparent animationType="fade" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.dim} onPress={() => setPicker(null)} accessibilityLabel="Close reactions">
          <View style={styles.picker}>
            {REACTIONS.map((e) => (
              <Pressable key={e} onPress={() => { if (picker) react(picker.id, match.id, picker.reactions[me] === e ? null : e); setPicker(null); }}
                style={[styles.emoji, picker?.reactions[me] === e && { backgroundColor: colors.blueSoft }]} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                <T size={26}>{e}</T>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      <MeetupSheet key={meetupKey} visible={meetup} resortId={resort?.id} onClose={() => setMeetup(false)}
        onSend={(p) => { sendMessage(match.id, { kind: 'meetup', body: `Meet at ${p.place} · ${p.when}`, payload: p }); setMeetup(false); }} />
    </View>
  );
}

function MeetupCard({ p, mine, onOpenMap }: { p: MeetupPayload; mine: boolean; onOpenMap: () => void }) {
  const hub = useData((s) => s.hubs.find((h) => h.id === p.resortId));
  return (
    <View style={[styles.meet, mine ? { borderColor: colors.cta } : null]}>
      <View style={styles.meetTop}>
        <View style={styles.meetIcon}><Icon name="pin" size={18} color={colors.onCta} /></View>
        <View style={{ flex: 1 }}>
          <T w={800} size={10} color={colors.gold} style={{ letterSpacing: 1 }}>MEETUP SPOT</T>
          <T w={800} size={15}>{p.place}</T>
        </View>
      </View>
      <View style={styles.meetRow}><Icon name="cal" size={14} color={colors.muted} /><T size={12.5} color={colors.text}>{p.when}</T></View>
      {hub && <View style={styles.meetRow}><Icon name="hubs" size={14} color={colors.muted} /><T size={12.5} color={colors.text}>{hub.name}, {hub.state}</T></View>}
      <Pressable onPress={onOpenMap} style={styles.meetMap} accessibilityRole="button"><T w={700} size={12} color={colors.accent}>Open on map</T><Icon name="chev" size={13} color={colors.accent} /></Pressable>
    </View>
  );
}

function MeetupSheet({ visible, resortId, onClose, onSend }: { visible: boolean; resortId?: string; onClose: () => void; onSend: (p: MeetupPayload) => void }) {
  const insets = useSafeAreaInsets();
  const hubs = useData((s) => s.hubs);
  const [rid, setRid] = useState(resortId ?? hubs[0]?.id);
  const hub = hubs.find((h) => h.id === rid);
  const spots = hub ? ['Base area', ...hub.lifts.map((l) => `${l.name} lift`), 'Summit', 'Main lodge'] : ['Base area'];
  const [place, setPlace] = useState('Base area');
  const [custom, setCustom] = useState('');
  const [when, setWhen] = useState(WHEN[0]);
  const finalPlace = custom.trim() || place;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBack}>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <T w={800} size={18} style={{ flex: 1 }}>Share a meetup spot</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={22} color={colors.ink} /></Pressable>
          </View>
          <T w={700} size={11} color={colors.muted} style={styles.lbl}>MOUNTAIN</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[...hubs].sort((a, b) => Number(b.id === resortId) - Number(a.id === resortId)).slice(0, 12).map((h) => (
              <Chip key={h.id} label={h.name} active={h.id === rid} onPress={() => { setRid(h.id); setPlace('Base area'); }} />
            ))}
          </ScrollView>
          <T w={700} size={11} color={colors.muted} style={styles.lbl}>WHERE</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {spots.map((s) => <Chip key={s} label={s} active={!custom.trim() && place === s} onPress={() => { setPlace(s); setCustom(''); }} />)}
          </View>
          <TextInput value={custom} onChangeText={setCustom} placeholder="Or type a spot (e.g. Rendezvous Lodge)" placeholderTextColor={colors.muted} style={[styles.input, { marginTop: 8, flex: 0 }]} />
          <T w={700} size={11} color={colors.muted} style={styles.lbl}>WHEN</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {WHEN.map((w) => <Chip key={w} label={w} active={when === w} onPress={() => setWhen(w)} />)}
          </View>
          <Button label={`Send: ${finalPlace}`} icon="send" style={{ marginTop: 18 }} onPress={() => onSend({ place: finalPlace, resortId: rid, when })} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  storyThumb: { width: 104, height: 160, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line },
  storyCap: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 6, backgroundColor: 'rgba(0,0,0,0.45)' },
  root: { flex: 1, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingBottom: 10, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line, zIndex: 2 },
  hBtn: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  live: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  context: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 },
  line: { flexDirection: 'row', justifyContent: 'flex-start' },
  mineLine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: 290, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20 },
  mine: { backgroundColor: colors.cta, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 6 },
  reacts: { position: 'absolute', bottom: -10, backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 5, paddingVertical: 1 },
  time: { marginTop: 3, marginHorizontal: 6 },
  composer: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg, paddingTop: 8 },
  iceHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 6 },
  meetBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.gold, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12 },
  input: { flex: 1, maxHeight: 120, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' },
  dim: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  picker: { flexDirection: 'row', gap: 4, backgroundColor: colors.surface, borderRadius: radius.pill, padding: 8, borderWidth: 1, borderColor: colors.line },
  emoji: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  meet: { width: 260, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.gold, padding: 12, gap: 6 },
  meetTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meetIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  meetRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meetMap: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 },
  sheetBack: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, width: '100%', maxWidth: 560, alignSelf: 'center' },
  lbl: { letterSpacing: 1, marginTop: 14, marginBottom: 6 },
});
