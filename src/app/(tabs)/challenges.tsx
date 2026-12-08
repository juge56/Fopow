/** Game hub: weekly objectives to join and complete, and the full badge collection. */
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BadgeGrid } from '@/components/BadgeGrid';
import { TAB_BAR_SPACE } from '@/components/Chrome';
import { Icon, type IconName } from '@/components/Icon';
import { ObjectiveCard } from '@/components/ObjectiveCard';
import { Card, ProgressBar, SectionHeader, Segmented, T } from '@/components/ui';
import { useData } from '@/store/useApp';
import { colors, radius } from '@/theme';

type Tab = 'weekly' | 'badges';

function Metric({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  return (
    <View style={styles.metric}>
      <Icon name={icon} size={18} color={colors.gold} strokeWidth={2} />
      <T w={800} size={18} color={colors.white}>{value}</T>
      <T w={600} size={10.5} color="rgba(255,255,255,0.72)" style={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</T>
    </View>
  );
}

export default function Challenges() {
  const [tab, setTab] = useState<Tab>('weekly');
  const { objectives, badges, week } = useData((s) => ({ objectives: s.objectives, badges: s.badges, week: s.week }));
  const active = objectives.filter((o) => o.joined);
  const open = objectives.filter((o) => !o.joined);
  const done = active.filter((o) => o.progress[0] >= o.progress[1]).length;
  const earned = badges.filter((b) => b.earnedAt);
  const locked = badges.filter((b) => !b.earnedAt).sort((a, b) => b.progress![0] / b.progress![1] - a.progress![0] / a.progress![1]);
  const nextUp = locked[0];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={styles.hero}>
        <T w={800} size={11} color={colors.gold} style={{ letterSpacing: 1.4 }}>WEEK {week.number} · RESETS IN {week.daysLeft} DAYS</T>
        <T display w={700} size={26} color={colors.cream} style={{ marginTop: 4 }}>Earn your turns</T>
        <T size={13} color="rgba(255,255,255,0.8)" style={{ marginTop: 2 }}>Join weekly challenges to earn points, unlock badges and climb the leaderboard.</T>
        <View style={styles.metrics}>
          <Metric icon="bolt" value={`${week.streak} wk`} label="Streak" />
          <Metric icon="star" value={week.points.toLocaleString('en-US')} label="Pts this week" />
          <Metric icon="trophy" value={`${earned.length}/${badges.length}`} label="Badges" />
        </View>
      </View>

      <Segmented value={tab} onChange={setTab} options={[['weekly', 'Weekly objectives'], ['badges', 'Badges']]} />

      {tab === 'weekly' && (
        <>
          <SectionHeader title="Your challenges" />
          <Card style={styles.summary}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T w={700} size={13.5}>{done} of {active.length} completed this week</T>
              <T size={12} color={colors.muted}>{week.daysLeft} days left</T>
            </View>
            <ProgressBar value={active.length ? done / active.length : 0} gold style={{ marginTop: 8 }} />
          </Card>
          <View style={styles.list}>
            {active.length ? active.map((o) => <ObjectiveCard key={o.id} o={o} withAction />)
              : <T size={13} color={colors.muted}>Join a challenge below to start earning this week.</T>}
          </View>
          {open.length > 0 && (
            <>
              <SectionHeader title="Open to join" />
              <View style={styles.list}>{open.map((o) => <ObjectiveCard key={o.id} o={o} withAction />)}</View>
            </>
          )}
        </>
      )}

      {tab === 'badges' && (
        <>
          {nextUp && (
            <>
              <SectionHeader title="Closest to unlocking" />
              <Card style={styles.next}>
                <View style={styles.nextIc}><Icon name={nextUp.icon as IconName} color={colors.goldDeep} /></View>
                <View style={{ flex: 1, gap: 4 }}>
                  <T w={700} size={14}>{nextUp.name}</T>
                  <T size={12} color={colors.muted}>{nextUp.description}</T>
                  <ProgressBar value={nextUp.progress![0] / nextUp.progress![1]} gold />
                  <T size={11.5} color={colors.muted}>{nextUp.progress![0]} of {nextUp.progress![1]} · {nextUp.points} pts</T>
                </View>
              </Card>
            </>
          )}
          <SectionHeader title={`Earned (${earned.length})`} />
          <BadgeGrid list={earned} />
          <SectionHeader title={`Still to earn (${locked.length})`} />
          <BadgeGrid list={locked} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.accent, margin: 16, marginBottom: 0, borderRadius: radius.xl, padding: 18 },
  metrics: { flexDirection: 'row', gap: 8, marginTop: 16 },
  metric: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: radius.md, paddingVertical: 10, alignItems: 'center', gap: 2 },
  summary: { marginHorizontal: 16, marginBottom: 10, padding: 14 },
  list: { gap: 10, paddingHorizontal: 16 },
  next: { flexDirection: 'row', gap: 12, marginHorizontal: 16, padding: 14, alignItems: 'flex-start' },
  nextIc: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
