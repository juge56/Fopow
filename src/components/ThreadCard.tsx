import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { Thread } from '@/data/types';
import { firstName, timeAgo } from '@/lib/format';
import { useApp, useData } from '@/store/useApp';
import { colors, fonts, radius } from '@/theme';
import { Avatar, Button, Card, T } from './ui';

/** A board post with its replies and a reply box. `where` labels the channel when shown out of context. */
export function ThreadCard({ thread, where }: { thread: Thread; where?: string }) {
  const users = useData((s) => s.users);
  const reply = useApp((s) => s.reply);
  const [draft, setDraft] = useState('');
  const author = users[thread.userId];
  if (!author) return null;
  const send = () => {
    const v = draft.trim();
    if (!v) return;
    reply(thread.id, v);
    setDraft('');
  };
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Avatar src={author.avatar} name={author.name} size={34} />
        <View style={{ flex: 1 }}>
          <T w={700} size={13.5}>{author.name}</T>
          <T size={11.5} color={colors.muted}>{where ? `${where} · ` : ''}{timeAgo(thread.createdAt)} ago</T>
        </View>
      </View>
      <T size={13.5}>{thread.text}</T>
      {thread.replies.map((r) => {
        const u = users[r.userId];
        if (!u) return null;
        return (
          <View key={r.id} style={styles.reply}>
            <Avatar src={u.avatar} name={u.name} size={24} />
            <T size={13} style={{ flex: 1 }}><T w={700} size={13}>{firstName(u.name)} </T>{r.text}</T>
          </View>
        );
      })}
      <View style={styles.cin}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} placeholder={`Reply to ${firstName(author.name)}`} placeholderTextColor={colors.muted}
          style={styles.input} accessibilityLabel="Reply" returnKeyType="send" maxLength={1000} />
        <Button small variant="secondary" label="Reply" onPress={send} disabled={!draft.trim()} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  reply: { flexDirection: 'row', gap: 8, marginLeft: 14, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.line, marginTop: 4 },
  cin: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  input: { flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, fontSize: 16, fontFamily: fonts[500], color: colors.ink },
});
