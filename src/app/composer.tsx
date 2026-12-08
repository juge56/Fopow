/**
 * New post screen (the + in the header).
 * Pick a photo or video, then drag it to choose what shows in the feed card, or pick
 * "Fit" to show all of it. That framing is saved with the post (posts.frame).
 * Tag a resort and friends, write a caption, and optionally share the photo to your
 * story. Guests get the join prompt instead of posting.
 */
import { close } from '@/lib/nav';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { type GestureResponderEvent, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { clamp01, FramedMedia, frameBox } from '@/components/FramedMedia';
import type { MediaFrame } from '@/data/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { PostVideo } from '@/components/PostVideo';
import { Avatar, Button, Chip, T } from '@/components/ui';
import { firstName } from '@/lib/format';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius } from '@/theme';

function Label({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.label}>
      <Icon name={icon} size={15} color={colors.muted} />
      <T w={700} size={12} color={colors.muted} style={{ letterSpacing: 0.4, textTransform: 'uppercase' }}>{text}</T>
    </View>
  );
}

export default function Composer() {
  const insets = useSafeAreaInsets();
  // "Your story" on the feed opens this with ?story=1.
  const params = useLocalSearchParams<{ story?: string }>();
  const { users, hubs, matches, me } = useData((s) => ({ users: s.users, hubs: s.hubs, matches: s.matches, me: s.me }));
  const { createPost, showToast, requireAccount } = useApp.getState();
  const [picked, setPicked] = useState<{ uri: string; video: boolean; mime?: string } | null>(null);
  const uri = picked?.uri ?? null;
  const [toStory, setToStory] = useState(params.story === '1');
  // How the photo or video sits in its feed card; dragged into place below.
  const [frame, setFrame] = useState<MediaFrame | undefined>();
  const card = useRef({ w: 0, h: 0 });
  const drag = useRef({ x0: 0, y0: 0, fx: 0.5, fy: 0.5 });
  const dragHandlers = {
    onStartShouldSetResponder: () => !!frame && !frame.fit,
    onMoveShouldSetResponder: () => !!frame && !frame.fit,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      if (frame) drag.current = { x0: e.nativeEvent.pageX, y0: e.nativeEvent.pageY, fx: frame.fx, fy: frame.fy };
    },
    onResponderMove: (e: GestureResponderEvent) => {
      if (!frame || !card.current.w) return;
      const box = frameBox(card.current.w, card.current.h, { ...frame, fit: false });
      const ex = box.width - card.current.w, ey = box.height - card.current.h;
      const d = drag.current;
      // Drag the picture: moving it right shows more of its left side.
      setFrame({
        ...frame,
        fx: ex > 1 ? clamp01(d.fx - (e.nativeEvent.pageX - d.x0) / ex) : 0.5,
        fy: ey > 1 ? clamp01(d.fy - (e.nativeEvent.pageY - d.y0) / ey) : 0.5,
      });
    },
  };
  const MAX_MB = 50;
  const [loc, setLoc] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [text, setText] = useState('');
  // Tag your crew first, then other riders from your home mountain.
  const friends = useMemo(() => {
    const crew = matches.map((m) => m.otherId).filter((id) => users[id]);
    const locals = Object.values(users).filter((u) => u.id !== me && !crew.includes(u.id) && u.homeResortId === users[me].homeResortId).map((u) => u.id);
    return [...crew, ...locals].slice(0, 12);
  }, [matches, users, me]);
  const [resortId, setResortId] = useState<string | undefined>();
  const label = (h: { name: string; state: string }) => `${h.name}, ${h.state}`;
  const suggestions = hubs.filter((h) => label(h).toLowerCase().includes(loc.toLowerCase()) && label(h) !== loc).slice(0, 6);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85, videoMaxDuration: 60 });
    if (res.canceled) return;
    const a = res.assets[0];
    const video = a.type === 'video' || !!a.mimeType?.startsWith('video/');
    if (video && a.fileSize && a.fileSize > MAX_MB * 1024 * 1024) { showToast(`That video is over ${MAX_MB} MB. Trim it and try again.`); return; }
    setPicked({ uri: a.uri, video, mime: a.mimeType ?? (video ? 'video/mp4' : undefined) });
    setFrame(a.width && a.height ? { w: a.width, h: a.height, fx: 0.5, fy: 0.5 } : undefined);
  };

  const share = () => {
    if (!requireAccount('share posts')) return;
    createPost({
      location: loc, resortId: hubs.find((h) => label(h) === loc)?.id ?? resortId,
      media: picked && !picked.video ? { kind: 'uri', uri: picked.uri } : undefined,
      video: picked?.video ? { uri: picked.uri, mime: picked.mime } : undefined,
      frame: picked ? frame : undefined,
      text: text.trim(), tagged: tags, toStory: toStory && !!picked && !picked.video,
    });
    close();
    router.navigate('/');
    showToast(picked?.video ? 'Uploading your video…' : toStory && picked ? 'Posted to your feed and story' : 'Posted to your feed');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {picked ? (
          <>
            {/* Same shape as the feed card, so what you frame here is what everyone sees. */}
            <View style={[styles.frameCard, { aspectRatio: picked.video ? 4 / 5 : 826 / 520 }]} {...dragHandlers}
              accessibilityLabel="Drag to choose what shows in the post">
              {picked.video ? <PostVideo uri={picked.uri} frame={frame} active />
                : (
                  <FramedMedia frame={frame} onSize={(w, h) => { card.current = { w, h }; }}>
                    <Image source={{ uri: picked.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </FramedMedia>
                )}
              {/* PostVideo frames itself; measure the card for drags either way. */}
              <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => { card.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }} />
            </View>
            <View style={styles.frameBar}>
              {frame && (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Chip label="Fill" active={!frame.fit} onPress={() => setFrame({ ...frame, fit: false })} />
                  <Chip label="Fit" active={!!frame.fit} onPress={() => setFrame({ ...frame, fit: true })} />
                </View>
              )}
              <T size={12} color={colors.muted} style={{ flex: 1 }} numberOfLines={2}>
                {!frame ? '' : frame.fit ? 'Shows the whole thing' : 'Drag to choose what’s in frame'}
              </T>
              <Pressable onPress={pick} style={styles.change} accessibilityRole="button" accessibilityLabel="Change photo or video">
                <Icon name="camera" size={15} /><T w={700} size={12.5}>Change</T>
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable style={styles.drop} onPress={pick} accessibilityRole="button" accessibilityLabel="Add a photo or video">
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Icon name="upload" size={34} color={colors.accent} />
              <T w={700} size={15}>Add a photo or video</T>
              <T size={13} color={colors.muted}>Tap to choose from your library</T>
            </View>
          </Pressable>
        )}

        <View style={styles.fld}>
          <Label icon="pin" text="Tag a place" />
          <TextInput value={loc} onChangeText={(v) => { setLoc(v); setResortId(undefined); }} placeholder="Search resorts and spots" placeholderTextColor={colors.muted} style={styles.inp} accessibilityLabel="Tag a place" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 7, marginTop: 8 }}>
            {suggestions.map((h) => <Chip key={h.id} icon="pin" label={label(h)} onPress={() => { setLoc(label(h)); setResortId(h.id); }} />)}
          </ScrollView>
        </View>

        <View style={styles.fld}>
          <Label icon="crew" text="Tag friends" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {friends.map((u) => {
              const on = tags.includes(u);
              return (
                <Pressable key={u} style={{ alignItems: 'center', width: 62, gap: 4 }} onPress={() => setTags((t) => (on ? t.filter((x) => x !== u) : [...t, u]))}
                  accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={users[u].name}>
                  <Avatar src={users[u].avatar} name={users[u].name} size={52} ring={on ? colors.accent : 'transparent'} style={{ borderWidth: 3 }} />
                  <T w={on ? 700 : 500} size={11} color={on ? colors.ink : colors.muted}>{firstName(users[u].name)}</T>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.fld}>
          <Label icon="msg" text="Description" />
          <TextInput value={text} onChangeText={setText} multiline maxLength={280} placeholder="How was the snow? What did you ride?" placeholderTextColor={colors.muted}
            style={[styles.inp, { minHeight: 110, textAlignVertical: 'top' }]} accessibilityLabel="Description" />
          <T size={11.5} color={colors.muted} style={{ textAlign: 'right', marginTop: 4 }}>{text.length}/280</T>
        </View>

        <Pressable style={[styles.fld, styles.storyRow, (!picked || picked.video) && { opacity: 0.5 }]} disabled={!picked || picked.video}
          onPress={() => setToStory((v) => !v)} accessibilityRole="switch" accessibilityState={{ checked: toStory && !!picked && !picked.video, disabled: !picked || picked.video }}>
          <View style={{ flex: 1 }}>
            <T w={700} size={14}>Share to your story</T>
            <T size={12} color={colors.muted}>{picked?.video ? 'Stories are photos for now' : 'Riders can reply to it, and replies land in your chats'}</T>
          </View>
          <Switch value={toStory && !!picked && !picked.video} onValueChange={setToStory} disabled={!picked || picked.video}
            trackColor={{ true: colors.cta, false: colors.surfaceAlt }} thumbColor={colors.white} />
        </Pressable>

        <View style={styles.fld}>
          <Button label="Share to feed" onPress={share} disabled={!uri && !text.trim()} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  drop: { margin: 16, aspectRatio: 4 / 3, borderRadius: radius.xl, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.faint, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 },
  frameCard: { marginHorizontal: 16, marginTop: 16, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  frameBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 10, marginBottom: 16 },
  fld: { marginHorizontal: 16, marginBottom: 16 },
  storyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  inp: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
