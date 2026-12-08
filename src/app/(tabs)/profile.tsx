/**
 * Profile tab: your cover, avatar, level, season stats, scrapbook, badges and the
 * weekly leaderboard, plus today's tracked ski day (DayCard).
 * Level is derived from points: level = 1 + floor(points / 125).
 * Guests see a banner inviting them to make an account, and "Leave guest mode"
 * instead of "Log out".
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TAB_BAR_SPACE } from '@/components/Chrome';
import { DayCard } from '@/components/DayCard';
import { Icon } from '@/components/Icon';
import { Medal } from '@/components/Medal';
import { Avatar, Button, Card, ProgressBar, SectionHeader, Segmented, Stat, T } from '@/components/ui';
import { img } from '@/lib/images';
import { useApp, useData } from '@/store/useApp';
import { colors, radius } from '@/theme';

type Tab = 'season' | 'scrap' | 'board';

function Leaderboard() {
  const { leaders, users, me, badges, season } = useData((s) => ({ leaders: s.leaders, users: s.users, me: s.me, badges: s.badges, season: s.season }));
  const earned = badges.filter((b) => b.earnedAt).length;
  const rankColors = [colors.gold, '#aab4c3', '#b8733a'];
  return (
    <Card style={{ marginHorizontal: 16, marginTop: 14, overflow: 'hidden' }}>
      {[...leaders].sort((a, b) => b.score - a.score).map((l, i) => {
        const mine = l.userId === me;
        return (
          <View key={l.userId} style={[styles.lbRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }, mine && { backgroundColor: '#eef3fb' }]}>
            <View style={[styles.rank, i < 3 && { backgroundColor: rankColors[i] }]}><T w={800} size={12} color={i === 2 ? colors.white : colors.ink}>{i + 1}</T></View>
            <Avatar src={users[l.userId].avatar} size={36} />
            <View style={{ flex: 1 }}>
              <T w={600} size={14}>{users[l.userId].name}{mine ? ' (You)' : ''}</T>
              <T size={11.5} color={colors.muted}>{mine ? earned : l.badges} badges · {mine ? `${Math.round(season.vertFt / 1000)}K` : l.vert} ft</T>
            </View>
            <T w={800} size={15}>{l.score.toLocaleString('en-US')}</T>
          </View>
        );
      })}
    </Card>
  );
}

export default function Profile() {
  const [tab, setTab] = useState<Tab>('season');
  const { me, users, season, badges, scrapbook, leaders } = useData((s) => ({
    me: s.me, users: s.users, season: s.season, badges: s.badges, scrapbook: s.scrapbook, leaders: s.leaders,
  }));
  const user = users[me];
  const points = leaders.find((l) => l.userId === me)?.score ?? user.score ?? 0;
  // 125 points per level; titles every few levels.
  const level = 1 + Math.floor(points / 125);
  const toNext = level * 125 - points;
  const title = level >= 12 ? 'Powder Hound' : level >= 8 ? 'Mountain Regular' : level >= 4 ? 'Weekend Warrior' : 'First Chair';
  const { requireAccount, signOut } = useApp.getState();

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <Image source={img(user.cover ?? 'cover')} style={styles.cover} contentFit="cover" />
      <View style={styles.who}>
        <Avatar src={user.avatar} name={user.name} size={92} ring={colors.surface} style={{ borderWidth: 4 }} />
        <View style={{ flex: 1, paddingTop: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T display w={700} size={25}>{user.name}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
            {!!user.home && <View style={styles.meta}><Icon name="pin" size={13} color={colors.muted} /><T size={12} color={colors.muted}>{user.home}</T></View>}
            {!!user.sport && <View style={styles.meta}><Icon name="ski" size={13} color={colors.muted} /><T size={12} color={colors.muted}>{user.sport}</T></View>}
          </View>
        </View>
      </View>
      {!!user.bio && <T size={13} color={colors.text} style={{ paddingHorizontal: 16, paddingTop: 10 }}>{user.bio}</T>}
      {user.isGuest && (
        <Pressable style={styles.guest} onPress={() => requireAccount('save your profile and stats')} accessibilityRole="button">
          <Icon name="lock" size={18} color={colors.onCta} />
          <View style={{ flex: 1 }}>
            <T w={800} size={13.5} color={colors.onCta}>You’re browsing as a guest</T>
            <T size={12} color={colors.onCta}>Create a free account to post, match, chat and track days.</T>
          </View>
          <Icon name="chev" size={18} color={colors.onCta} />
        </Pressable>
      )}

      <Card style={styles.level}>
        <View style={styles.levelN}><T w={900} size={20} color="#201600">{level}</T></View>
        <View style={{ flex: 1, gap: 4 }}>
          <T display w={700} size={17}>Level {level} · {title}</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={11.5} color={colors.muted}>{points.toLocaleString('en-US')} season points</T>
            <T size={11.5} color={colors.muted}>{toNext.toLocaleString('en-US')} to level {level + 1}</T>
          </View>
          <ProgressBar value={1 - toNext / 125} gold />
        </View>
      </Card>

      <Segmented value={tab} onChange={setTab} options={[['season', 'Season'], ['scrap', 'Scrapbook'], ['board', 'Leaderboard']]} />

      {tab === 'season' && (
        <>
          <SectionHeader title="Your statistics" action="View all" onAction={() => router.push('/stats')} />
          <View style={styles.tiles}>
            <Stat label="Days" value={season.days} />
            <Stat label="Vertical" value={`${Math.round(season.vertFt / 1000)}K`} unit="ft" />
          </View>
          <View style={[styles.tiles, { marginTop: 10 }]}>
            <Stat label="Distance" value={season.distMi.toFixed(1)} unit="mi" />
            <Stat label="Top speed" value={season.topMph} unit="mph" />
          </View>

          <SectionHeader title="Badges earned" action="Challenges" onAction={() => router.navigate('/challenges')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingHorizontal: 16, paddingBottom: 6 }}>
            {badges.filter((b) => b.earnedAt).map((b) => (
              <Pressable key={b.id} onPress={() => router.push({ pathname: '/badge/[id]', params: { id: b.id } })} accessibilityRole="button" accessibilityLabel={b.name}>
                <Medal badge={b} />
              </Pressable>
            ))}
          </ScrollView>

          <SectionHeader title="Latest day tracked" />
          <DayCard />
        </>
      )}

      {tab === 'scrap' && (
        <>
          <View style={styles.sgrid}>
            {scrapbook.map((s) => (
              <Pressable key={s.id} style={styles.scrap} onPress={() => router.push({ pathname: '/scrapbook/[id]', params: { id: s.id } })} accessibilityLabel={s.title}>
                <Image source={img(s.photo)} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={styles.scrapTag}><T w={600} size={10.5} color={colors.white}>{s.date.split(',')[0]} · {s.place.split(',')[0]}</T></View>
              </Pressable>
            ))}
          </View>
          <T size={12.5} color={colors.muted} style={{ textAlign: 'center' }}>Tap a photo to open the scrapbook page for that day.</T>
        </>
      )}

      {tab === 'board' && (
        <>
          <Leaderboard />
          <T size={12.5} color={colors.muted} style={{ textAlign: 'center', marginTop: 12 }}>Season score among your friends</T>
        </>
      )}
      <Button label={user.isGuest ? 'Leave guest mode' : 'Log out'} icon="logout" variant="secondary" style={styles.logout}
        onPress={async () => { await signOut(); router.replace('/welcome'); }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  guest: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 14, padding: 12, borderRadius: radius.lg, backgroundColor: colors.gold },
  cover: { width: '100%', height: 150 },
  who: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingHorizontal: 16, marginTop: -34 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16, marginTop: 14, padding: 14 },
  levelN: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', gap: 10, paddingHorizontal: 16 },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  sgrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 16 },
  scrap: { width: '48.3%', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  logout: { marginHorizontal: 16, marginTop: 28 },
  scrapTag: { position: 'absolute', left: 8, bottom: 8, backgroundColor: 'rgba(15,22,38,0.65)', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 },
});
