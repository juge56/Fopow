/**
 * App state. Mutations update the UI right away (optimistic) and then call
 * Supabase through `api`; failures show a toast and roll back where it matters.
 * Chats and boards also receive live updates from Supabase Realtime.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { api, auth, type Snapshot } from '@/data/api';
import type { Level, Match, Media, MediaFrame, MeetupPayload, Message, Post, Rsvp, Thread, TrackedDay } from '@/data/types';
import { M_TO_FT } from '@/lib/tracking';

/** Temporary id for something shown before the database has saved it (swapped for the real id after). */
const tmpId = () => `tmp-${Math.random().toString(36).slice(2, 10)}`;
const ONBOARDED_KEY = 'fopow.onboarded';
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/** 'unknown' only until the saved session has been checked at startup. */
type AuthState = 'unknown' | 'signedOut' | 'signedIn';

/**
 * Everything on screen. The Snapshot part (me, users, posts, matches, messages, hubs...)
 * comes from api.load() after sign-in; it's empty while signed out. Use useData() in
 * screens to read it once it has loaded.
 */
interface State extends Partial<Snapshot> {
  /** startup finished (session checked, welcome flag read) */
  ready: boolean;
  auth: AuthState;
  /** message shown on the retry screen when loading a signed-in rider's data failed */
  loadError: string | null;
  /** whether this device has finished the welcome screen (saved on device) */
  onboarded: boolean;
  /** stories viewed this session (their ring turns grey) */
  seenStories: Record<string, true>;
  /** position in the Crew swipe deck */
  deckIndex: number;
  /** the message currently shown in the toast (id changes so repeats re-show) */
  toast: { id: number; text: string } | null;
  /** the resort the map is showing (nearest by GPS, or picked) */
  mapResortId: string | null;
  /** set when a guest tries something that needs an account; drives the join prompt */
  joinPrompt: string | null;
}

/**
 * What screens can do. Anything that changes data first checks requireAccount() (guests
 * get the join prompt instead), updates the screen immediately, then saves through api;
 * if saving fails it shows a toast and undoes the change.
 */
interface Actions {
  /** Startup: read the saved session and welcome flag, load data if signed in, start live updates. */
  hydrate(): Promise<void>;
  /** Reload everything from the database (retries a few times on a bad connection). */
  refresh(): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  /** needsConfirmation: Supabase wants the email confirmed before the first sign-in. */
  signUp(email: string, password: string, name: string): Promise<{ needsConfirmation: boolean }>;
  signOut(): Promise<void>;
  /** Anonymous Supabase session: can read everything public, can't change anything. */
  continueAsGuest(): Promise<void>;
  /** True for real accounts. For guests, opens the join prompt (saying why) and returns false. */
  requireAccount(why: string): boolean;
  closeJoinPrompt(): void;
  /** Remember (on this device) that the welcome screen was seen. */
  setOnboarded(done: boolean): void;
  /** Short message at the top of the screen for a couple of seconds. */
  showToast(text: string): void;
  markStorySeen(id: string): void;
  /** forceOn: double-tap like, which never un-likes. */
  toggleLike(postId: string, forceOn?: boolean): void;
  addComment(postId: string, text: string): void;
  /** Uploads the photo or video, saves the post (and its framing), and optionally a one-slide story. */
  createPost(input: { location: string; resortId?: string; media?: Media; video?: { uri: string; mime?: string }; frame?: MediaFrame; text: string; tagged: string[]; toStory?: boolean }): void;
  /** Swipe on the top rider in the Crew deck. Resolves to the match when it was mutual. */
  swipe(accept: boolean, superLike?: boolean): Promise<Match | null>;
  /** Reload the deck (riders you haven't swiped on yet). */
  resetDeck(): Promise<void>;
  /** Join or leave a resort hub ("Your mountains"). */
  toggleHub(hubId: string): void;
  /** Post on a message board (general, region or resort channel). */
  newThread(channelId: string, text: string): void;
  reply(threadId: string, text: string): void;
  rsvp(eventId: string, value: Exclude<Rsvp, null>): void;
  /** Join or leave a weekly challenge (demo content for now). */
  toggleObjective(id: string): void;
  /** Save a tracked or imported ski day; the database adds its runs and vertical to your season. */
  saveDay(day: TrackedDay): void;
  setDayPhoto(media: Media): void;
  /** kind 'meetup' sends a meetup-spot card (place, time, resort). */
  sendMessage(matchId: string, msg: { kind?: 'text' | 'meetup'; body: string; payload?: MeetupPayload }): void;
  /** Sends a reply to a rider's story as a chat message (opening the chat if needed). Resolves to the chat id. */
  replyToStory(storyId: string, slide: number, text: string): Promise<string | null>;
  /** Add (or with null, remove) your emoji reaction on a message. */
  react(messageId: string, matchId: string, emoji: string | null): void;
  /** Mark the other rider's messages in a chat as read (drives "Read" receipts and unread badges). */
  markRead(matchId: string): void;
  updateProfile(patch: { name?: string; bio?: string; home?: string; level?: Level; terrain?: string[]; homeResortId?: string; avatarUri?: string }): Promise<void>;
  /** Which resort the Map tab shows. */
  setMapResort(id: string): void;
}

export type AppState = State & Actions;

let unsubscribeLive: (() => void) | null = null;
let unsubscribeAuth: (() => void) | null = null;

export const useApp = create<AppState>()((set, get) => {
  const me = () => get().me!;
  const fail = (e: unknown) => get().showToast(errText(e));

  // Add a message to its chat, or update it if we already have it (keeps local reactions).
  const upsertMessage = (m: Message) => set((s) => {
    const list = s.messages?.[m.matchId] ?? [];
    if (list.some((x) => x.id === m.id)) return { messages: { ...s.messages, [m.matchId]: list.map((x) => (x.id === m.id ? { ...m, reactions: x.reactions } : x)) } };
    return { messages: { ...s.messages, [m.matchId]: [...list, m] } };
  });

  // Live updates from Supabase Realtime: new messages, read receipts, reactions, new matches
  // and board posts appear without a refresh. Row level security still decides what each
  // rider receives.
  const startLive = () => {
    unsubscribeLive?.();
    unsubscribeLive = api.subscribe({
      onMessage: (m) => {
        if (!get().matches?.some((x) => x.id === m.matchId)) return;
        upsertMessage(m);
      },
      onMessageUpdate: upsertMessage,
      onReaction: ({ messageId, profileId, emoji }) => set((s) => {
        const messages = { ...s.messages };
        for (const k of Object.keys(messages)) {
          if (!messages[k].some((m) => m.id === messageId)) continue;
          messages[k] = messages[k].map((m) => {
            if (m.id !== messageId) return m;
            const reactions = { ...m.reactions };
            if (emoji) reactions[profileId] = emoji; else delete reactions[profileId];
            return { ...m, reactions };
          });
        }
        return { messages };
      }),
      onMatch: async (matchId) => {
        if (get().matches?.some((m) => m.id === matchId)) return;
        const m = await api.getMatch(matchId, me()).catch(() => null);
        if (m) set((s) => ({ matches: [m, ...(s.matches ?? [])] }));
      },
      onThread: (t) => set((s) => (s.threads?.some((x) => x.id === t.id) ? {} : { threads: [t, ...(s.threads ?? [])] })),
      onReply: (r) => set((s) => ({
        threads: s.threads?.map((t) => (t.id !== r.threadId || t.replies.some((x) => x.id === r.id) ? t
          : { ...t, replies: [...t.replies, { id: r.id, userId: r.userId, text: r.text }] })),
      })),
    });
  };

  return {
    ready: false,
    auth: 'unknown',
    loadError: null,
    onboarded: false,
    seenStories: {},
    deckIndex: 0,
    toast: null,
    mapResortId: null,
    joinPrompt: null,

    async hydrate() {
      const flag = await AsyncStorage.getItem(ONBOARDED_KEY).catch(() => null);
      set({ onboarded: flag === '1' });
      unsubscribeAuth?.();
      unsubscribeAuth = auth.onChange((signedIn) => {
        const was = get().auth;
        if (signedIn && was !== 'signedIn') { set({ auth: 'signedIn' }); get().refresh(); }
        if (!signedIn && was === 'signedIn') {
          unsubscribeLive?.(); unsubscribeLive = null;
          set({ auth: 'signedOut', me: undefined, users: undefined, matches: undefined, messages: undefined });
        }
      });
      if (await auth.hasSession()) {
        set({ auth: 'signedIn' });
        await get().refresh();
      } else {
        set({ auth: 'signedOut' });
      }
      set({ ready: true });
    },

    async refresh() {
      try {
        // A brand-new account's profile is created by a database trigger; give it a moment if needed.
        let snap: Snapshot | null = null;
        for (let i = 0; i < 4 && !snap; i++) {
          snap = await api.load().catch((e) => { if (i === 3) throw e; return null; });
          if (!snap) await new Promise((r) => setTimeout(r, 600));
        }
        set({ ...snap!, deckIndex: 0, loadError: null });
        startLive();
      } catch (e) {
        set({ loadError: errText(e) });
      }
    },

    async signIn(email, password) {
      await auth.signIn(email, password);
      set({ auth: 'signedIn' });
      await get().refresh();
    },

    async signUp(email, password, name) {
      const res = await auth.signUp(email, password, name);
      if (!res.needsConfirmation) { set({ auth: 'signedIn' }); await get().refresh(); }
      return res;
    },

    async signOut() {
      unsubscribeLive?.(); unsubscribeLive = null;
      await auth.signOut();
      set({ auth: 'signedOut', me: undefined, users: undefined, matches: undefined, messages: undefined, deckIndex: 0 });
    },

    async continueAsGuest() {
      await auth.signInAsGuest();
      set({ auth: 'signedIn' });
      await get().refresh();
    },

    requireAccount(why) {
      const s = get();
      if (!s.me || !s.users?.[s.me]?.isGuest) return true;
      set({ joinPrompt: why });
      return false;
    },

    closeJoinPrompt() {
      set({ joinPrompt: null });
    },

    setOnboarded(done) {
      set({ onboarded: done });
      (done ? AsyncStorage.setItem(ONBOARDED_KEY, '1') : AsyncStorage.removeItem(ONBOARDED_KEY)).catch(() => {});
    },

    showToast(text) {
      set({ toast: { id: Date.now(), text } });
    },

    markStorySeen(id) {
      set((s) => ({ seenStories: { ...s.seenStories, [id]: true } }));
    },

    toggleLike(postId, forceOn) {
      if (!get().requireAccount('like posts')) return;
      const post = get().posts?.find((p) => p.id === postId);
      if (!post) return;
      const liked = forceOn ? true : !post.liked;
      if (liked === post.liked) return;
      const apply = (on: boolean) => set((s) => ({
        posts: s.posts!.map((p) => (p.id === postId ? { ...p, liked: on, likes: p.likes + (on ? 1 : -1) } : p)),
      }));
      apply(liked);
      api.setLike(postId, me(), liked).catch((e) => { apply(!liked); fail(e); });
    },

    addComment(postId, text) {
      if (!get().requireAccount('comment')) return;
      const id = tmpId();
      set((s) => ({ posts: s.posts!.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, { id, userId: me(), text }] } : p)) }));
      api.addComment(postId, me(), text)
        .then((real) => set((s) => ({ posts: s.posts!.map((p) => (p.id !== postId ? p : { ...p, comments: p.comments.map((c) => (c.id === id ? { ...c, id: real } : c)) })) })))
        .catch((e) => {
          set((s) => ({ posts: s.posts!.map((p) => (p.id !== postId ? p : { ...p, comments: p.comments.filter((c) => c.id !== id) })) }));
          fail(e);
        });
    },

    createPost({ location, resortId, media, video, frame, text, tagged, toStory }) {
      if (!get().requireAccount('share posts')) return;
      const hub = resortId ? get().hubs?.find((h) => h.id === resortId) : undefined;
      const elevation = hub?.summitFt ? `${hub.summitFt.toLocaleString('en-US')} ft` : undefined;
      const id = tmpId();
      const post: Post = { id, userId: me(), location: location || undefined, elevation, media, video: video?.uri, frame, chips: [], likes: 0, liked: false, createdAt: Date.now(), text, comments: [], tagged };
      set((s) => ({ posts: [post, ...s.posts!] }));
      api.createPost(me(), { location, resortId, elevation, media, video, frame, text, tagged, toStory })
        .then((r) => set((s) => ({
          posts: s.posts!.map((p) => (p.id === id ? { ...p, id: r.id, media: r.media ?? p.media, video: r.video ?? p.video, createdAt: r.createdAt } : p)),
          ...(r.story ? { stories: [r.story, ...(s.stories ?? [])] } : {}),
        })))
        .catch((e) => { set((s) => ({ posts: s.posts!.filter((p) => p.id !== id) })); fail(e); });
    },

    async swipe(accept, superLike = false) {
      if (!get().requireAccount('match with riders')) return null;
      const { riders, deckIndex } = get();
      const rider = riders?.[deckIndex];
      if (!rider) return null;
      set({ deckIndex: deckIndex + 1 });
      try {
        const match = await api.swipe(me(), rider.id, accept, superLike);
        if (match) {
          set((s) => ({ matches: s.matches?.some((m) => m.id === match.id) ? s.matches : [match, ...(s.matches ?? [])] }));
          // The database sends the opening message from a seed rider; fetch it if realtime has not delivered it yet.
          return match;
        }
        if (accept) get().showToast(superLike ? `Super like sent to ${rider.name.split(' ')[0]}` : `Request sent to ${rider.name.split(' ')[0]}`);
      } catch (e) { fail(e); }
      return null;
    },

    async resetDeck() {
      await get().refresh();
    },

    toggleHub(hubId) {
      if (!get().requireAccount('join mountain hubs')) return;
      const hub = get().hubs?.find((h) => h.id === hubId);
      if (!hub) return;
      const joined = !hub.joined;
      const apply = (on: boolean) => set((s) => ({ hubs: s.hubs!.map((h) => (h.id === hubId ? { ...h, joined: on } : h)) }));
      apply(joined);
      api.setHubMembership(hubId, me(), joined).catch((e) => { apply(!joined); fail(e); });
    },

    newThread(channelId, text) {
      if (!get().requireAccount('post on the mountain board')) return;
      const id = tmpId();
      const thread: Thread = { id, channelId, userId: me(), createdAt: Date.now(), text, replies: [] };
      set((s) => ({ threads: [thread, ...(s.threads ?? [])] }));
      api.createThread(channelId, me(), text)
        .then((real) => set((s) => ({
          // realtime may already have added the real row; keep exactly one copy
          threads: s.threads!.some((t) => t.id === real.id) ? s.threads!.filter((t) => t.id !== id) : s.threads!.map((t) => (t.id === id ? real : t)),
        })))
        .catch((e) => { set((s) => ({ threads: s.threads!.filter((t) => t.id !== id) })); fail(e); });
    },

    reply(threadId, text) {
      if (!get().requireAccount('reply on the board')) return;
      const id = tmpId();
      set((s) => ({ threads: s.threads!.map((t) => (t.id === threadId ? { ...t, replies: [...t.replies, { id, userId: me(), text }] } : t)) }));
      api.reply(threadId, me(), text)
        .then((real) => set((s) => ({
          threads: s.threads!.map((t) => (t.id !== threadId ? t : {
            ...t, replies: t.replies.some((r) => r.id === real) ? t.replies.filter((r) => r.id !== id) : t.replies.map((r) => (r.id === id ? { ...r, id: real } : r)),
          })),
        })))
        .catch((e) => { set((s) => ({ threads: s.threads!.map((t) => (t.id !== threadId ? t : { ...t, replies: t.replies.filter((r) => r.id !== id) })) })); fail(e); });
    },

    rsvp(eventId, value) {
      if (!get().requireAccount('RSVP to trips and events')) return;
      const ev = get().events?.find((e) => e.id === eventId);
      if (!ev) return;
      const prev = ev.rsvp;
      const next: Rsvp = prev === value ? null : value;
      const apply = (r: Rsvp) => set((s) => ({ events: s.events!.map((e) => (e.id === eventId ? { ...e, rsvp: r } : e)) }));
      apply(next);
      api.rsvp(eventId, me(), next).catch((e) => { apply(prev); fail(e); });
      if (next) get().showToast(next === 'going' ? 'You’re going. Added to your trips.' : 'Marked as maybe');
    },

    toggleObjective(id) {
      if (!get().requireAccount('join weekly challenges')) return;
      set((s) => ({ objectives: s.objectives!.map((o) => (o.id === id ? { ...o, joined: !o.joined } : o)) }));
    },

    saveDay(day) {
      if (!get().requireAccount('save your ski days')) return;
      const vertFt = day.down * M_TO_FT;
      set((s) => ({
        lastDay: day,
        season: {
          days: s.season!.days + 1,
          vertFt: s.season!.vertFt + vertFt,
          distMi: s.season!.distMi + day.distMi,
          runs: s.season!.runs + day.runs,
          topMph: Math.max(s.season!.topMph, Math.round(day.maxMph)),
        },
        leaders: s.leaders!.map((l) => (l.userId === me() ? { ...l, score: l.score + Math.round(vertFt / 100) } : l)),
      }));
      api.saveDay(me(), day, get().mapResortId ?? undefined).catch(fail);
    },

    setDayPhoto(media) {
      if (!get().requireAccount('add photos to your days')) return;
      set((s) => ({ lastDay: { ...s.lastDay!, photo: media } }));
    },

    sendMessage(matchId, { kind = 'text', body, payload }) {
      if (!get().requireAccount('message riders')) return;
      const id = tmpId();
      const temp: Message = { id, matchId, senderId: me(), kind, body, payload, createdAt: Date.now(), reactions: {} };
      set((s) => ({ messages: { ...s.messages, [matchId]: [...(s.messages?.[matchId] ?? []), temp] } }));
      api.sendMessage(matchId, me(), { kind, body, payload })
        .then((real) => set((s) => {
          const list = s.messages![matchId] ?? [];
          const next = list.some((m) => m.id === real.id) ? list.filter((m) => m.id !== id) : list.map((m) => (m.id === id ? real : m));
          return { messages: { ...s.messages, [matchId]: next } };
        }))
        .catch((e) => {
          set((s) => ({ messages: { ...s.messages, [matchId]: (s.messages![matchId] ?? []).filter((m) => m.id !== id) } }));
          fail(e);
        });
    },

    async replyToStory(storyId, slide, text) {
      if (!get().requireAccount('reply to stories')) return null;
      const story = get().stories?.find((x) => x.id === storyId);
      const body = text.trim();
      if (!story?.userId || !body) return null;
      const s = story.slides[slide] ?? story.slides[0];
      try {
        const matchId = await api.openChat(story.userId, story.id);
        if (!get().matches?.some((m) => m.id === matchId)) {
          const m = await api.getMatch(matchId, me());
          if (m) set((st) => ({ matches: st.matches?.some((x) => x.id === m.id) ? st.matches : [m, ...(st.matches ?? [])] }));
        }
        const msg = await api.sendMessage(matchId, me(), { kind: 'story', body, payload: { storyId: story.id, image: s.image, caption: s.text } });
        set((st) => {
          const list = st.messages?.[matchId] ?? [];
          return list.some((m) => m.id === msg.id) ? {} : { messages: { ...st.messages, [matchId]: [...list, msg] } };
        });
        return matchId;
      } catch (e) {
        fail(e);
        return null;
      }
    },

    react(messageId, matchId, emoji) {
      if (!get().requireAccount('react to messages')) return;
      const meId = me();
      set((s) => ({
        messages: {
          ...s.messages,
          [matchId]: (s.messages?.[matchId] ?? []).map((m) => {
            if (m.id !== messageId) return m;
            const reactions = { ...m.reactions };
            if (emoji) reactions[meId] = emoji; else delete reactions[meId];
            return { ...m, reactions };
          }),
        },
      }));
      if (!messageId.startsWith('tmp-')) api.react(messageId, meId, emoji).catch(fail);
    },

    markRead(matchId) {
      const meId = me();
      const unread = (get().messages?.[matchId] ?? []).some((m) => m.senderId !== meId && !m.readAt);
      if (!unread) return;
      const now = Date.now();
      set((s) => ({ messages: { ...s.messages, [matchId]: (s.messages![matchId] ?? []).map((m) => (m.senderId !== meId && !m.readAt ? { ...m, readAt: now } : m)) } }));
      api.markRead(matchId).catch(() => {});
    },

    async updateProfile({ homeResortId, avatarUri, ...rest }) {
      if (!get().requireAccount('edit your profile')) return;
      const { avatar } = await api.updateProfile({ ...rest, home_resort_id: homeResortId, avatarUri });
      set((s) => ({
        users: { ...s.users, [me()]: { ...s.users![me()], ...rest, ...(homeResortId ? { homeResortId } : {}), ...(avatar ? { avatar, photo: avatar } : {}) } },
      }));
    },

    setMapResort(id) {
      set({ mapResortId: id });
    },
  };
});

/** Returns a loaded slice of state. Only use under the signed-in layout, which waits for data. */
export function useData<T>(pick: (s: Required<Snapshot> & AppState) => T): T {
  return useApp(useShallow((s) => pick(s as Required<Snapshot> & AppState)));
}

/** Unread messages across all chats, for the tab badge. */
export function unreadCount(s: Pick<AppState, 'messages' | 'me'>) {
  let n = 0;
  for (const list of Object.values(s.messages ?? {})) for (const m of list) if (m.senderId !== s.me && !m.readAt) n++;
  return n;
}
