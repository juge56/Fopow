/**
 * Resort hub (/hub/<resort id>): conditions, lift status, the resort's message board,
 * and a "View map" button that opens the Map tab on this resort.
 */
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThreadCard } from '@/components/ThreadCard';
import { Button, Card, SectionHeader, Stat, T } from '@/components/ui';
import type { LiftStatus } from '@/data/types';
import { img } from '@/lib/images';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius } from '@/theme';

const STATUS: Record<LiftStatus, { label: string; fg: string; bg: string }> = {
  open: { label: 'Open', fg: colors.green, bg: colors.greenSoft },
  hold: { label: 'On hold', fg: colors.gold, bg: colors.goldSoft },
  closed: { label: 'Closed', fg: colors.red, bg: colors.redSoft },
};

export default function HubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { hub, allThreads } = useData((s) => ({ hub: s.hubs.find((h) => h.id === id), allThreads: s.threads }));
  const threads = useMemo(() => allThreads.filter((t) => t.channelId === `m-${id}`), [allThreads, id]);
  const { toggleHub, newThread, setMapResort } = useApp.getState();
  const [draft, setDraft] = useState('');
  if (!hub) return <T style={{ padding: 20 }}>This hub isn’t available.</T>;
  const open = hub.lifts.filter((l) => l.status === 'open').length;
  const post = () => { const v = draft.trim(); if (v) { newThread(hub.channelId, v); setDraft(''); } };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: `${hub.name}, ${hub.state}` }} />
      <View>
        <Image source={img(hub.photo)} style={{ width: '100%', height: 180 }} contentFit="cover" />
        <Button small label={hub.joined ? 'Joined' : 'Join hub'} icon={hub.joined ? 'check' : undefined} variant={hub.joined ? 'secondary' : 'primary'}
          onPress={() => toggleHub(hub.id)} style={{ position: 'absolute', right: 14, bottom: 14 }} />
        <Button small variant="secondary" icon="map" label="View map" onPress={() => { setMapResort(hub.id); router.navigate('/map'); }} style={{ position: 'absolute', left: 14, bottom: 14 }} />
      </View>

      <SectionHeader title="Conditions" />
      <View style={styles.tiles}><Stat label="New snow" value={hub.newSnow} /><Stat label="Base depth" value={hub.base} /></View>
      <View style={[styles.tiles, { marginTop: 10 }]}><Stat label="Summit temp" value={hub.temp} />{hub.lifts.length > 0 ? <Stat label="Lifts open" value={open} unit={`of ${hub.lifts.length}`} /> : <Stat label="Summit" value={hub.summitFt ? hub.summitFt.toLocaleString('en-US') : '–'} unit="ft" />}</View>
      <T size={12} color={colors.muted} style={{ marginHorizontal: 16, marginTop: 8 }}>{hub.members} members</T>

      {hub.lifts.length > 0 && <SectionHeader title="Lift status" />}
      {hub.lifts.length > 0 && <Card style={{ marginHorizontal: 16 }}>
        {hub.lifts.map((l, i) => (
          <View key={l.name} style={[styles.lift, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
            <T w={500} size={13.5}>{l.name}</T>
            <View style={[styles.st, { backgroundColor: STATUS[l.status].bg }]}><T w={700} size={11} color={STATUS[l.status].fg}>{STATUS[l.status].label}</T></View>
          </View>
        ))}
      </Card>}

      <SectionHeader title={`${hub.name} chat`} />
      <View style={styles.cin}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={post} placeholder={`Share conditions with ${hub.name}`} placeholderTextColor={colors.muted}
          style={styles.input} accessibilityLabel="New discussion post" />
        <Button small label="Post" onPress={post} disabled={!draft.trim()} />
      </View>
      <View style={{ gap: 12, paddingHorizontal: 16 }}>
        {threads.length ? threads.map((t) => <ThreadCard key={t.id} thread={t} />) : <T size={13} color={colors.muted}>No posts yet. Share how it’s skiing.</T>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  lift: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 11 },
  st: { borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3 },
  cin: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 12 },
  input: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
