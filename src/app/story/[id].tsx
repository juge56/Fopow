/**
 * Story viewer (/story/<story id>), Instagram style: tap right/left for next/previous,
 * hold to pause, bars across the top show progress.
 * Replying (or tapping the heart) sends a real chat message to the rider who posted
 * the story; replyToStory() in the store opens the chat if there isn't one yet.
 * Resort live reports have no author, so they have no reply box.
 */
import { close } from '@/lib/nav';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useLatest } from '@/lib/hooks';
import { Animated, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import { Avatar, Pill, Scrim, T } from '@/components/ui';
import { firstName } from '@/lib/format';
import { img } from '@/lib/images';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts } from '@/theme';

const SLIDE_MS = 4500;

export default function StoryViewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { stories, users, me } = useData((s) => ({ stories: s.stories, users: s.users, me: s.me }));
  const { markStorySeen, showToast, replyToStory } = useApp.getState();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [si, setSi] = useState(() => Math.max(0, stories.findIndex((s) => s.id === id)));
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const story = stories[si];
  const s = story.slides[slide];
  const name = story.resort ?? users[story.userId!].name;
  // Replies go to the rider who posted the story (resort live reports have no one to reply to).
  const canReply = !!story.userId && story.userId !== me;

  const send = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    const chat = await replyToStory(story.id, slide, draft);
    setSending(false);
    if (chat) { setDraft(''); setPaused(false); showToast(`Reply sent to ${firstName(name)} · it’s in your chats`); }
  };

  const step = (d: 1 | -1) => {
    if (d > 0) {
      if (slide + 1 < story.slides.length) setSlide(slide + 1);
      else if (si + 1 < stories.length) { setSi(si + 1); setSlide(0); }
      else close();
    } else if (slide > 0) setSlide(slide - 1);
    else if (si > 0) { setSi(si - 1); setSlide(stories[si - 1].slides.length - 1); }
    else progress.setValue(0);
  };
  const stepRef = useLatest(step);

  useEffect(() => { markStorySeen(story.id); }, [story.id, markStorySeen]);

  // Reset the bar on every new slide (declared first so it runs before the timer effect).
  const current = useRef(0);
  useEffect(() => {
    const sub = progress.addListener(({ value }) => { current.current = value; });
    return () => progress.removeListener(sub);
  }, [progress]);
  useEffect(() => { progress.setValue(0); current.current = 0; }, [si, slide, progress]);

  useEffect(() => {
    if (paused) return;
    const anim = Animated.timing(progress, { toValue: 1, duration: SLIDE_MS * (1 - current.current), useNativeDriver: false });
    anim.start(({ finished }) => { if (finished) stepRef.current(1); });
    return () => anim.stop();
  }, [si, slide, paused, progress, stepRef]);

  return (
    <View style={styles.outer}><View style={styles.root}>
      <Image source={img(s.image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
      <Scrim from={0.55} strength={0.85} />
      <View style={[styles.bars, { top: insets.top + 10 }]}>
        {story.slides.map((_, j) => (
          <View key={j} style={styles.bar}>
            {j < slide ? <View style={[styles.fill, { width: '100%' }]} />
              : j === slide ? <Animated.View style={[styles.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /> : null}
          </View>
        ))}
      </View>
      <View style={[styles.head, { top: insets.top + 22 }]}>
        {story.cover ? <View style={styles.cover}><Image source={img(story.cover)} style={{ width: '100%', height: '100%' }} /></View> : <Avatar src={users[story.userId!].avatar} size={34} />}
        <T w={700} size={14} color={colors.white} style={{ flex: 1 }}>{name} <T size={12} color="#d5deeb">· {story.live ? 'Live report' : `${slide + 1}h ago`}</T></T>
        <Pressable onPress={() => close()} hitSlop={10} accessibilityLabel="Close story"><Icon name="x" color={colors.white} size={26} /></Pressable>
      </View>

      <Pressable style={[styles.tap, { left: 0, width: '35%' }]} onPress={() => step(-1)} accessibilityLabel="Previous" />
      <Pressable style={[styles.tap, { right: 0, width: '65%' }]} onPress={() => step(1)} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel="Next" />

      <View style={[styles.cap, { bottom: insets.bottom + 84 }]} pointerEvents="none">
        <T w={700} size={19} color={colors.white}>{s.text}</T>
        {s.report && <View style={styles.rep}>{s.report.map((r) => <Pill dark key={r}><T w={600} size={12} color={colors.white}>{r}</T></Pill>)}</View>}
      </View>

      {canReply && (
        <View style={[styles.reply, { bottom: insets.bottom + 20 }]}>
          <TextInput value={draft} onChangeText={setDraft} placeholder={`Reply to ${firstName(name)}…`} placeholderTextColor="#e6ebf3" style={styles.input}
            onFocus={() => setPaused(true)} onBlur={() => { if (!draft.trim()) setPaused(false); }}
            onSubmitEditing={send} returnKeyType="send" maxLength={1000} accessibilityLabel={`Reply to ${firstName(name)}`} />
          {draft.trim() ? (
            <Pressable onPress={send} disabled={sending} accessibilityRole="button" accessibilityLabel="Send reply" hitSlop={8}><Icon name="send" color={colors.white} size={26} /></Pressable>
          ) : (
            <Pressable onPress={() => replyToStory(story.id, slide, '❤️').then((c) => { if (c) showToast(`Sent ❤️ to ${firstName(name)}`); })} accessibilityRole="button" accessibilityLabel="Send a heart" hitSlop={8}><Icon name="heart" color={colors.white} size={26} /></Pressable>
          )}
        </View>
      )}
    </View></View>
  );
}

const styles = StyleSheet.create({
  // Full-bleed on phones; a centered phone-width column on tablets and desktop browsers.
  outer: { flex: 1, backgroundColor: '#000' },
  root: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: '#000', overflow: 'hidden' },
  bars: { position: 'absolute', left: 10, right: 10, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.white },
  head: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 3 },
  cover: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden' },
  tap: { position: 'absolute', top: 90, bottom: 150 },
  cap: { position: 'absolute', left: 16, right: 16 },
  rep: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  reply: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { flex: 1, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11, color: colors.white, fontSize: 16, fontFamily: fonts[500], backgroundColor: 'rgba(0,0,0,0.3)' },
});
