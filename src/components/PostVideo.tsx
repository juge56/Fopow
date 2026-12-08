/**
 * A video in a feed post: starts muted and paused, tap the play button to play,
 * the speaker button for sound. Loops like a social clip. Uses expo-video, which
 * plays in Expo Go, development builds and the browser.
 */
import { useEvent } from 'expo';
import { useIsFocused } from 'expo-router';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Media, MediaFrame } from '@/data/types';
import { mediaSource, videoSource } from '@/lib/images';
import { FramedMedia } from './FramedMedia';
import { Icon } from './Icon';

/** The player is a native object we control imperatively (outside React state). */
const setMuted = (p: VideoPlayer, muted: boolean) => { p.muted = muted; };

/** `uri` is a bundled video key (see lib/images.ts), an uploaded video's URL, or a local file. */
export function PostVideo({ uri, poster, frame, active = false }: { uri: string; poster?: Media; frame?: MediaFrame; active?: boolean }) {
  const player = useVideoPlayer(videoSource(uri), (p) => { p.loop = true; p.muted = true; });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [started, setStarted] = useState(false);
  const [muted, setMutedState] = useState(true);
  // Autoplay while on screen, unless the rider paused it themselves.
  // Also pause while another screen (like the full-screen viewer) covers the feed.
  const focused = useIsFocused();
  const live = active && focused;
  const userPaused = useRef(false);
  useEffect(() => {
    if (live && !userPaused.current) player.play();
    if (!live) player.pause();
  }, [live, player]);

  const toggle = () => {
    if (isPlaying) { userPaused.current = true; player.pause(); }
    else { userPaused.current = false; player.play(); setStarted(true); }
  };
  const toggleSound = () => { setMuted(player, !muted); setMutedState(!muted); };

  return (
    <View style={StyleSheet.absoluteFill}>
      <FramedMedia frame={frame}>
        {/* Explicit 100% size: on the web a <video> otherwise keeps its own pixel size and gets cropped to its corner. */}
        <VideoView player={player} style={styles.fill} contentFit="cover" nativeControls={false} playsInline />
        {poster && !started && !isPlaying && <Image source={mediaSource(poster)} style={StyleSheet.absoluteFill} contentFit="cover" />}
      </FramedMedia>
      <Pressable onPress={toggle} style={[styles.play, isPlaying && styles.playing]} hitSlop={12}
        accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}>
        <Icon name={isPlaying ? 'pause' : 'play'} size={isPlaying ? 22 : 34} color="#fff" fill={isPlaying ? 'none' : '#fff'} strokeWidth={isPlaying ? 3 : 1.5} />
      </Pressable>
      {(started || isPlaying) && (
        <Pressable onPress={toggleSound} style={styles.sound} hitSlop={10} accessibilityRole="button" accessibilityLabel={muted ? 'Turn sound on' : 'Mute'}>
          <Icon name={muted ? 'mute' : 'sound'} size={18} color="#fff" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  play: {
    position: 'absolute', alignSelf: 'center', top: '50%', marginTop: -36, width: 72, height: 72, borderRadius: 36,
    backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', paddingLeft: 4,
  },
  // While playing, the pause button shrinks into the top corner so it doesn't cover the clip or the location tag.
  playing: { top: 12, marginTop: 0, right: 12, alignSelf: 'auto', width: 40, height: 40, borderRadius: 20, paddingLeft: 0, borderWidth: 0 },
  sound: { position: 'absolute', right: 12, bottom: 12, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
});
