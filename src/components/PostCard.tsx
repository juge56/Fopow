import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { Post } from '@/data/types';
import { firstName, timeAgo } from '@/lib/format';
import { mediaSource } from '@/lib/images';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius } from '@/theme';
import { Icon } from './Icon';
import { FramedMedia } from './FramedMedia';
import { PostVideo } from './PostVideo';
import { Avatar, Button, Chip, T } from './ui';

/** `onScreen`: the feed tells video posts when they're visible so they can autoplay. */
export const PostCard = memo(function PostCard({ post, onScreen = false }: { post: Post; onScreen?: boolean }) {
  const users = useData((s) => s.users);
  const { toggleLike, addComment, showToast } = useApp.getState();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const burst = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (openTimer.current) clearTimeout(openTimer.current); }, []);
  const author = users[post.userId];

  // Double tap likes. On a video, a single tap opens it full screen, after a short
  // wait to make sure it wasn't the first half of a double tap.
  const tapMedia = () => {
    const now = Date.now();
    if (now - lastTap.current < 320) {
      if (openTimer.current) { clearTimeout(openTimer.current); openTimer.current = null; }
      toggleLike(post.id, true);
      burst.setValue(0);
      Animated.sequence([
        Animated.spring(burst, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 30, bounciness: 10 }),
        Animated.timing(burst, { toValue: 0, duration: 260, delay: 300, useNativeDriver: Platform.OS !== 'web' }),
      ]).start();
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    if (post.video) {
      openTimer.current = setTimeout(() => {
        openTimer.current = null;
        router.push({ pathname: '/video/[id]', params: { id: post.id } });
      }, 330);
    }
  };

  const submit = () => {
    const v = draft.trim();
    if (!v) return;
    addComment(post.id, v);
    setDraft('');
  };

  return (
    <View style={styles.post}>
      <View style={styles.top}>
        <Avatar src={author.avatar} size={38} />
        <View style={{ flex: 1 }}>
          <T display w={700} size={17}>{author.name}</T>
          <T size={12} color={colors.muted}>{post.location ? `${post.location} · ` : ''}{timeAgo(post.createdAt)}</T>
        </View>
      </View>

      {(post.media || post.video) && (
        <Pressable onPress={tapMedia} accessibilityHint={post.video ? 'Tap to watch full screen, double tap to like' : 'Double tap to like'} style={[styles.media, post.video && styles.videoMedia]}>
          {post.video ? <PostVideo uri={post.video} poster={post.media} frame={post.frame} active={onScreen} />
            : post.media && (
              <FramedMedia frame={post.frame}>
                <Image source={mediaSource(post.media)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
              </FramedMedia>
            )}
          {post.kind && <View style={styles.kind}><T w={800} size={10.5} color="#201600" style={{ letterSpacing: 0.6 }}>{post.kind.toUpperCase()}</T></View>}
          {post.location && (
            <View style={styles.tag}>
              <Icon name="pin" size={13} color={colors.gold} />
              <T w={600} size={12} color={colors.white}>{post.location.split(',')[0]}</T>
              {post.elevation && <T size={12} color="rgba(255,255,255,0.75)">· {post.elevation}</T>}
            </View>
          )}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { opacity: burst, transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
            <Icon name="heart" size={96} color={colors.white} fill={colors.white} strokeWidth={0} />
          </Animated.View>
        </Pressable>
      )}

      {post.chips.length > 0 && (
        <View style={styles.chips}>{post.chips.map((c) => <Chip key={c} label={c} />)}</View>
      )}

      <View style={styles.acts}>
        <Pressable onPress={() => toggleLike(post.id)} style={styles.act} accessibilityRole="button" accessibilityLabel={post.liked ? 'Unlike' : 'Like'} accessibilityState={{ selected: post.liked }}>
          <Icon name="heart" size={24} color={post.liked ? colors.red : colors.ink} fill={post.liked ? colors.red : 'none'} />
          <T w={600} size={13}>{post.likes}</T>
        </Pressable>
        <Pressable onPress={() => setOpen((o) => !o)} style={styles.act} accessibilityRole="button" accessibilityLabel="Comments">
          <Icon name="msg" size={24} />
          <T w={600} size={13}>{post.comments.length}</T>
        </Pressable>
        <Pressable onPress={() => showToast('Sharing is coming in the next release')} style={styles.act} accessibilityRole="button" accessibilityLabel="Share">
          <Icon name="send" size={23} />
        </Pressable>
      </View>

      <T size={13.5} style={styles.pad}>
        <T w={700} size={13.5}>{firstName(author.name)} </T>{post.text}
      </T>
      {post.tagged.length > 0 && <T size={12} color={colors.muted} style={styles.pad}>with {post.tagged.map((u) => firstName(users[u].name)).join(', ')}</T>}

      {open && (
        <View style={[styles.pad, { gap: 4, marginTop: 6 }]}>
          {post.comments.map((c) => (
            <T key={c.id} size={13}><T w={700} size={13}>{firstName(users[c.userId].name)} </T>{c.text}</T>
          ))}
          <View style={styles.cin}>
            <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={submit} placeholder="Add a comment" placeholderTextColor={colors.muted}
              style={styles.input} accessibilityLabel="Add a comment" returnKeyType="send" />
            <Button label="Post" small onPress={submit} disabled={!draft.trim()} />
          </View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  post: { backgroundColor: colors.surface, paddingTop: 14, paddingBottom: 14, borderBottomWidth: 8, borderBottomColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  // Videos are usually shot on phones, so they get a taller frame.
  videoMedia: { aspectRatio: 4 / 5 },
  media: { marginHorizontal: 12, aspectRatio: 826 / 520, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  kind: { position: 'absolute', left: 12, top: 12, backgroundColor: colors.gold, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7 },
  tag: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(20,28,45,0.62)', paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill },
  center: { alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 6 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 },
  pad: { paddingHorizontal: 16, paddingTop: 2 },
  cin: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  input: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
