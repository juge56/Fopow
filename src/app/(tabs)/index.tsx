/**
 * Feed tab: stories along the top, then posts.
 * "Your story" opens your own story, or the composer with "Share to your story" on.
 * Video posts autoplay muted while they're at least 60% on screen (FlatList
 * viewability tells each PostCard whether it's visible).
 */
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { Post } from '@/data/types';
import { TAB_BAR_SPACE } from '@/components/Chrome';
import { Icon } from '@/components/Icon';
import { PostCard } from '@/components/PostCard';
import { Avatar, T } from '@/components/ui';
import { Image } from 'expo-image';
import { firstName } from '@/lib/format';
import { img } from '@/lib/images';
import { useData } from '@/store/useApp';
import { colors } from '@/theme';

function Stories() {
  const { stories, users, me, seen } = useData((s) => ({ stories: s.stories, users: s.users, me: s.me, seen: s.seenStories }));
  const mine = stories.find((s) => s.userId === me);
  const others = stories.filter((s) => s.userId !== me);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storiesBar} contentContainerStyle={styles.stories}>
      {/* Two sibling buttons (no button inside a button): the ring views your story, the + adds to it. */}
      <View style={styles.story}>
        <View>
          <Pressable style={[styles.ring, !mine && styles.seen]} onPress={() => (mine ? router.push({ pathname: '/story/[id]', params: { id: mine.id } }) : router.push({ pathname: '/composer', params: { story: '1' } }))}
            accessibilityRole="button" accessibilityLabel={mine ? 'View your story' : 'Add to your story'}>
            <Avatar src={users[me].avatar} name={users[me].name} size={62} ring={colors.surface} />
          </Pressable>
          {mine && (
            <Pressable style={styles.plus} onPress={() => router.push({ pathname: '/composer', params: { story: '1' } })} hitSlop={6} accessibilityRole="button" accessibilityLabel="Add to your story">
              <Icon name="plus" size={12} color={colors.white} strokeWidth={3} />
            </Pressable>
          )}
          {!mine && <View style={styles.plus} pointerEvents="none"><Icon name="plus" size={12} color={colors.white} strokeWidth={3} /></View>}
        </View>
        <T size={11} color={colors.muted} numberOfLines={1}>Your story</T>
      </View>
      {others.map((s) => {
        const label = s.resort ?? firstName(users[s.userId!].name);
        const isSeen = !!seen[s.id];
        return (
          <Pressable key={s.id} style={styles.story} onPress={() => router.push({ pathname: '/story/[id]', params: { id: s.id } })} accessibilityRole="button" accessibilityLabel={`${label} story`}>
            <View style={[styles.ring, isSeen && styles.seen]}>
              {s.cover ? (
                <View style={styles.coverWrap}><Image source={img(s.cover)} style={{ width: '100%', height: '100%' }} contentFit="cover" /></View>
              ) : (
                <Avatar src={users[s.userId!].avatar} size={62} ring={colors.surface} />
              )}
              {s.live && !isSeen && <View style={styles.live}><T w={800} size={8.5} color={colors.white}>LIVE</T></View>}
            </View>
            <T size={11} color={colors.muted} numberOfLines={1}>{label}</T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Video posts autoplay (muted) while at least 60% visible, and pause when scrolled away. */
const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

export default function Feed() {
  const posts = useData((s) => s.posts);
  const [visible, setVisible] = useState<ReadonlySet<string>>(() => new Set());
  // FlatList needs this callback to stay the same for the life of the list.
  const onViewable = useCallback(({ viewableItems }: { viewableItems: { item: Post }[] }) => {
    setVisible(new Set(viewableItems.map((v) => v.item.id)));
  }, []);
  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PostCard post={item} onScreen={!!item.video && visible.has(item.id)} />}
      extraData={visible}
      viewabilityConfig={VIEWABILITY}
      onViewableItemsChanged={onViewable}
      ListHeaderComponent={<Stories />}
      contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}
      style={{ backgroundColor: colors.bg }}
    />
  );
}

const styles = StyleSheet.create({
  // The bar spans the full width; on wide screens the circles spread out evenly, on phones they scroll.
  storiesBar: { flexGrow: 0, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line },
  stories: { flexGrow: 1, justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  story: { width: 70, alignItems: 'center', gap: 6 },
  ring: { width: 70, height: 70, borderRadius: 35, padding: 3, backgroundColor: colors.goldDeep, alignItems: 'center', justifyContent: 'center' },
  seen: { backgroundColor: colors.line },
  coverWrap: { width: 62, height: 62, borderRadius: 31, overflow: 'hidden', borderWidth: 2, borderColor: colors.surface },
  plus: { position: 'absolute', right: -1, bottom: -1, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  live: { position: 'absolute', bottom: -5, backgroundColor: colors.red, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, borderWidth: 2, borderColor: colors.surface },
});
