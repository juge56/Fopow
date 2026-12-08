/**
 * Full-screen video, opened by tapping a video post. Shows the whole clip
 * (nothing cropped) with sound on and the player's own controls for scrubbing.
 * Close with the X, the back button, or by dragging down.
 */
import { useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Avatar, Button, T } from '@/components/ui';
import { videoSource } from '@/lib/images';
import { close } from '@/lib/nav';
import { useData } from '@/store/useApp';
import { colors } from '@/theme';

/**
 * Start playing once the player is on screen. Browsers may refuse sound without a
 * fresh tap; if it hasn't started shortly after, play muted (the speaker control unmutes).
 */
function autoplay(p: VideoPlayer) {
  p.play();
  return setTimeout(() => { if (!p.playing) { p.muted = true; p.play(); } }, 400);
}

export default function VideoViewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { post, users } = useData((s) => ({ post: s.posts.find((p) => p.id === id), users: s.users }));
  const player = useVideoPlayer(post?.video ? videoSource(post.video) : null, (p) => { p.loop = true; p.muted = false; });
  useEffect(() => {
    const t = autoplay(player);
    return () => clearTimeout(t);
  }, [player]);

  // Drag down to close. Only claims clearly vertical drags, so taps still reach the player controls.
  const drag = useRef({ y0: 0 });
  const handlers = {
    onMoveShouldSetResponder: (e: GestureResponderEvent) => {
      const { locationY } = e.nativeEvent;
      return drag.current.y0 > 0 && locationY - drag.current.y0 > 18;
    },
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => { drag.current.y0 = e.nativeEvent.locationY; return false; },
    onResponderRelease: (e: GestureResponderEvent) => { if (e.nativeEvent.locationY - drag.current.y0 > 110) close(); },
  };

  if (!post?.video) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <T size={15} color={colors.white} style={{ marginBottom: 14 }}>This video isn’t available.</T>
        <Button label="Back" onPress={() => close()} />
      </View>
    );
  }
  const author = users[post.userId];

  return (
    <View style={styles.root} {...handlers}>
      <VideoView player={player} style={styles.video} contentFit="contain" nativeControls allowsPictureInPicture={false} fullscreenOptions={{ enable: false }} />
      <View style={[styles.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable onPress={() => close()} style={styles.x} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close video">
          <Icon name="x" size={24} color={colors.white} />
        </Pressable>
        {author && (
          <View style={styles.who} pointerEvents="none">
            <Avatar src={author.avatar} name={author.name} size={30} />
            <View>
              <T w={700} size={13.5} color={colors.white}>{author.name}</T>
              {!!post.location && <T size={11.5} color="#cfd6e2">{post.location}</T>}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  video: { width: '100%', height: '100%' },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  x: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
