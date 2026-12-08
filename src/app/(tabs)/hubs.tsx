/**
 * Explore: your mountains with forecasts, powder alerts, then three views —
 * resort hubs (every mountain, grouped by region), trips & events, and the
 * mountain board (an all-mountain chat, a chat per region, a chat per mountain).
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { TAB_BAR_SPACE } from '@/components/Chrome';
import { Icon, type IconName } from '@/components/Icon';
import { ThreadCard } from '@/components/ThreadCard';
import { Avatar, Button, Card, Chip, Scrim, SectionHeader, Segmented, T } from '@/components/ui';
import type { Hub, TripEvent } from '@/data/types';
import { eventDate, timeAgo } from '@/lib/format';
import { img } from '@/lib/images';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius, REGIONS, type Region } from '@/theme';

type Tab = 'resorts' | 'events' | 'board';
const WX: Record<string, IconName> = { snow: 'snow', sun: 'sun', cloud: 'cloud' };
const DAYS = [0, 1, 2].map((d) => (d === 0 ? 'Today' : new Date(Date.now() + d * 864e5).toLocaleDateString('en-US', { weekday: 'short' })));
const regionName = (r: Region) => REGIONS.find(([k]) => k === r)?.[1] ?? r;
const matches = (h: Hub, q: string) => !q || `${h.name} ${h.state} ${regionName(h.region)}`.toLowerCase().includes(q);

function YourMountains({ hubs }: { hubs: Hub[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
      {hubs.map((r) => (
        <Card key={r.id} style={styles.resort} onPress={() => router.push({ pathname: '/hub/[id]', params: { id: r.id } })}>
          <Image source={img(r.photo)} style={styles.resortImg} contentFit="cover" />
          <T w={700} size={13} numberOfLines={1} style={{ marginTop: 8 }}>{r.name}</T>
          <T size={11} color={colors.muted}>{r.state} · {r.newSnow} new</T>
          <View style={styles.wx}>
            <View style={styles.wxCell}><Icon name="thermo" size={15} color={colors.text} /><T w={700} size={12}>{r.tempF ?? '–'}°</T></View>
            {r.forecast.slice(0, 3).map((f, i) => (
              <View key={i} style={styles.wxCell}><Icon name={WX[f] ?? 'cloud'} size={15} color={f === 'snow' ? colors.accent : colors.text} /><T size={10} color={colors.muted}>{DAYS[i]}</T></View>
            ))}
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

function Alerts() {
  const { alerts, users } = useData((s) => ({ alerts: s.alerts, users: s.users }));
  const { width } = useWindowDimensions();
  const w = Math.min(width, 480) * 0.82;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 12} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
      {alerts.map((a) => {
        const u = users[a.userId];
        return (
          <View key={a.id} style={[styles.alert, { width: w }]}>
            <Image source={img(a.photo)} style={StyleSheet.absoluteFill} contentFit="cover" />
            <Scrim from={0.25} />
            <View style={styles.alertIn}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={styles.redDot} /><T w={700} size={15} color={colors.white}>{a.place}</T>
              </View>
              <T size={12.5} color="#e3e9f2" style={{ marginTop: 3 }}>{a.text}</T>
              {u && (
                <View style={styles.alertWho}>
                  <Avatar src={u.avatar} name={u.name} size={20} />
                  <T size={11} color="#cfd8e6" numberOfLines={1} style={{ flexShrink: 1 }}>{u.name} </T>
                  <T size={11} color={colors.gold}>{'★'.repeat(a.stars)}</T>
                  <T size={11} color="#cfd8e6"> · {timeAgo(a.createdAt)} ago</T>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

function EventCard({ e }: { e: TripEvent }) {
  const { users, me } = useData((s) => ({ users: s.users, me: s.me }));
  const rsvp = useApp((s) => s.rsvp);
  const d = eventDate(e.date);
  const going = e.rsvp === 'going';
  // Every RSVP takes a seat or spot, whatever the event type.
  const left = Math.max(0, e.spots - (going ? 1 : 0));
  const people = [...e.going, ...(going ? [me] : [])].filter((u) => users[u]);
  return (
    <Card style={styles.ev}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={styles.date}><T w={700} size={10} color={colors.red} style={{ letterSpacing: 0.8 }}>{d.month}</T><T w={800} size={20}>{d.day}</T></View>
        <View style={{ flex: 1 }}>
          <T w={800} size={16}>{e.title}</T>
          <View style={styles.evLine}><Icon name={e.kind === 'carpool' ? 'car' : 'cal'} size={14} color={colors.muted} /><T size={12.5} color={colors.muted}>{e.subtitle}</T></View>
          {users[e.host] && <T size={12.5} color={colors.muted}>Hosted by {users[e.host].name}</T>}
        </View>
      </View>
      <View style={styles.evFoot}>
        <View style={styles.stack}>
          {people.slice(0, 4).map((u, i) => <Avatar key={u} src={users[u].avatar} name={users[u].name} size={26} ring={colors.surface} style={{ marginLeft: i ? -9 : 0 }} />)}
          <T size={12} color={colors.muted} style={{ marginLeft: 8, flexShrink: 1 }}>{people.length} going · {left} {e.kind === 'carpool' ? 'seats' : 'spots'} left</T>
        </View>
        <Button small label="Maybe" variant={e.rsvp === 'maybe' ? 'primary' : 'secondary'} onPress={() => rsvp(e.id, 'maybe')} />
        <Button small label="Going" icon={going ? 'check' : undefined} variant={going ? 'primary' : 'secondary'} disabled={!going && left === 0} onPress={() => rsvp(e.id, 'going')} />
      </View>
    </Card>
  );
}

function Board({ query }: { query: string }) {
  const { hubs, threads, channels } = useData((s) => ({ hubs: s.hubs, threads: s.threads, channels: s.channels }));
  const newThread = useApp((s) => s.newThread);
  const [region, setRegion] = useState<Region | null>(null);
  const [mountain, setMountain] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const q = query.trim().toLowerCase();

  const channelId = mountain ? `m-${mountain}` : region ? `r-${region}` : 'general';
  const channel = channels.find((c) => c.id === channelId);
  const inRegion = region ? hubs.filter((h) => h.region === region && matches(h, q)) : [];
  const list = threads.filter((t) => t.channelId === channelId);
  const count = (id: string) => threads.filter((t) => t.channelId === id).length;
  const post = () => { const v = draft.trim(); if (v) { newThread(channelId, v); setDraft(''); } };

  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label="All mountains" icon="hubs" active={!region} onPress={() => { setRegion(null); setMountain(null); }} />
        {REGIONS.map(([k, label]) => (
          <Chip key={k} label={`${label}${count(`r-${k}`) ? ` · ${count(`r-${k}`)}` : ''}`} active={region === k} onPress={() => { setRegion(k); setMountain(null); }} />
        ))}
      </ScrollView>
      {region && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Chip label={`All of ${regionName(region)}`} active={!mountain} onPress={() => setMountain(null)} />
          {inRegion.map((h) => (
            <Chip key={h.id} label={`${h.name}${count(h.channelId) ? ` · ${count(h.channelId)}` : ''}`} icon="pin" active={mountain === h.id} onPress={() => setMountain(h.id)} />
          ))}
        </ScrollView>
      )}
      <View>
        <T w={800} size={17}>{channel?.name ?? 'All mountains'}</T>
        <T size={12} color={colors.muted}>
          {mountain ? 'Conditions and plans for this mountain only' : region ? `Everything ${regionName(region)}: roads, storms, trips` : 'The all-mountain chat for every rider on FoPOW'}
        </T>
      </View>
      <View style={styles.cin}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={post} placeholder={`Post to ${channel?.name ?? 'the board'}`} placeholderTextColor={colors.muted}
          style={styles.input} accessibilityLabel="New board post" maxLength={1000} />
        <Button small label="Post" onPress={post} disabled={!draft.trim()} />
      </View>
      {list.length ? list.map((t) => <ThreadCard key={t.id} thread={t} />) : (
        <T size={13} color={colors.muted} style={{ textAlign: 'center', paddingVertical: 16 }}>Nothing here yet. Be the first to post.</T>
      )}
    </View>
  );
}

export default function Explore() {
  const [tab, setTab] = useState<Tab>('resorts');
  const [query, setQuery] = useState('');
  const { hubs, events, users, me } = useData((s) => ({ hubs: s.hubs, events: s.events, users: s.users, me: s.me }));
  const q = query.trim().toLowerCase();
  const mine = useMemo(() => {
    const home = users[me].homeResortId;
    const list = hubs.filter((h) => h.joined || h.id === home);
    return list.length ? list : hubs.filter((h) => ['jackson', 'abasin', 'loveland', 'aspen'].includes(h.id));
  }, [hubs, users, me]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }} keyboardShouldPersistTaps="handled">
      <View style={styles.search}>
        <Icon name="search" size={17} color={colors.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search mountains, states, regions" placeholderTextColor={colors.muted}
          style={styles.searchInput} accessibilityLabel="Search mountains" returnKeyType="search" />
      </View>
      {!q && (
        <>
          <SectionHeader title={hubs.some((h) => h.joined) ? 'Your mountains' : 'Popular mountains'} style={{ marginTop: 14 }} />
          <YourMountains hubs={mine} />
          <SectionHeader title="Powder alerts near you" />
          <Alerts />
        </>
      )}

      <Segmented value={tab} onChange={setTab} options={[['resorts', 'Resort hubs'], ['events', 'Trips & events'], ['board', 'Mountain board']]} />
      <View style={{ marginTop: 14, gap: 12, paddingHorizontal: 16 }}>
        {tab === 'resorts' && REGIONS.map(([key, label]) => {
          const list = hubs.filter((h) => h.region === key && matches(h, q));
          if (!list.length) return null;
          return (
            <View key={key} style={{ gap: 10 }}>
              <T w={700} size={11} color={colors.muted} style={{ letterSpacing: 1, marginTop: 4 }}>{label.toUpperCase()}</T>
              {list.map((h) => {
                const open = h.lifts.filter((l) => l.status === 'open').length;
                return (
                  <Card key={h.id} style={styles.hub} onPress={() => router.push({ pathname: '/hub/[id]', params: { id: h.id } })}>
                    <Image source={img(h.photo)} style={styles.hubImg} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <T w={800} size={16}>{h.name}, {h.state}</T>
                      <T size={12} color={colors.muted} style={{ marginTop: 2, marginBottom: 8 }}>{h.members} members{h.joined ? ' · Joined' : ''}</T>
                      <View style={styles.kv}>
                        <View style={styles.kvItem}><T w={700} size={11} color={colors.accent}>{h.newSnow} new</T></View>
                        <View style={styles.kvItem}><T w={600} size={11}>{h.base} base</T></View>
                        {h.lifts.length > 0 && <View style={styles.kvItem}><T w={700} size={11} color={colors.green}>{open}/{h.lifts.length} lifts</T></View>}
                      </View>
                    </View>
                    <Icon name="chev" size={20} color={colors.muted} />
                  </Card>
                );
              })}
            </View>
          );
        })}
        {tab === 'resorts' && !hubs.some((h) => matches(h, q)) && <T size={13} color={colors.muted}>No mountains match “{query}”.</T>}
        {tab === 'events' && events.map((e) => <EventCard key={e.id} e={e} />)}
        {tab === 'board' && <Board query={query} />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 14, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
  resort: { width: 168, padding: 10 },
  resortImg: { width: '100%', aspectRatio: 203 / 151, borderRadius: 12 },
  wx: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
  wxCell: { alignItems: 'center', gap: 2 },
  alert: { aspectRatio: 16 / 9, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  alertIn: { position: 'absolute', left: 14, right: 14, bottom: 12 },
  redDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  alertWho: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  hub: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  hubImg: { width: 76, height: 76, borderRadius: 14 },
  kv: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kvItem: { backgroundColor: colors.surfaceAlt, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
  ev: { padding: 14 },
  date: { width: 50, height: 56, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  evLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  evFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  stack: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  cin: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
