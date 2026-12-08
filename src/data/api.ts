/**
 * Data access boundary. Screens never query Supabase directly: they go through
 * the store, and the store goes through `api`. Every table is protected by row
 * level security, so these calls can only do what the signed-in rider may do.
 *
 * Badges, objectives, the scrapbook and the weekly cycle are still demo content
 * from `seed.ts` (they need game rules on the server before they can be real).
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { captchaToken as captchaToken_ } from '@/lib/captcha';
import { supabase } from '@/lib/supabase';
import * as seed from './seed';
import type {
  Alert, Badge, Channel, Hub, LeaderRow, Level, Match, Media, MeetupPayload, Message, Objective, Post, Rider, Rsvp,
  MediaFrame, ScrapbookEntry, Season, Story, StoryPayload, Thread, TrackedDay, TripEvent, User, Week,
} from './types';

export interface Snapshot {
  me: string;
  users: Record<string, User>;
  posts: Post[];
  stories: Story[];
  riders: Rider[];
  alerts: Alert[];
  hubs: Hub[];
  channels: Channel[];
  threads: Thread[];
  events: TripEvent[];
  matches: Match[];
  messages: Record<string, Message[]>;
  badges: Badge[];
  objectives: Objective[];
  scrapbook: ScrapbookEntry[];
  leaders: LeaderRow[];
  season: Season;
  week: Week;
  lastDay: TrackedDay;
}

/* ---------------- row mappers ---------------- */
type Row = Record<string, any>;
const ts = (v: string | null | undefined) => (v ? Date.parse(v) : 0);
const kFt = (ft: number) => (ft >= 1e6 ? `${(ft / 1e6).toFixed(2)}M` : `${Math.round(ft / 1000)}K`);
const LIMIT = 200;

function toUser(r: Row): User {
  return {
    id: r.id, name: r.name, avatar: r.avatar ?? undefined, photo: r.photo ?? undefined, cover: r.cover ?? undefined,
    home: r.home ?? undefined, bio: r.bio ?? undefined, sport: r.sport ?? undefined, age: r.age ?? undefined,
    level: r.level ?? undefined, terrain: r.terrain ?? [], homeResortId: r.home_resort_id ?? undefined, status: r.status ?? undefined,
    season: { days: r.season_days, vertFt: r.season_vert_ft, distMi: Number(r.season_dist_mi), topMph: r.season_top_mph, runs: r.season_runs },
    score: r.score, badges: r.badges_count, isSeed: r.is_seed, isGuest: !!r.is_guest,
  };
}

function toHub(r: Row, joined: Set<string>): Hub {
  return {
    id: r.id, name: r.name, state: r.state, region: r.region, lat: r.lat, lon: r.lon, summitFt: r.summit_ft ?? undefined,
    photo: r.photo ?? 'cover', tempF: r.temp_f ?? undefined, forecast: r.forecast ?? [],
    members: r.members_label ?? '0', newSnow: `${r.new_snow_in ?? 0} in`, base: `${r.base_in ?? 0} in`,
    temp: r.temp_f != null ? `${r.temp_f}°F` : '–', joined: joined.has(r.id), lifts: r.lifts ?? [], channelId: `m-${r.id}`,
  };
}

const toMedia = (ref: string | null): Media | undefined => (ref ? (ref.startsWith('http') ? { kind: 'uri', uri: ref } : { kind: 'asset', key: ref }) : undefined);

function toMessage(r: Row): Message {
  const reactions: Record<string, string> = {};
  for (const x of r.message_reactions ?? []) reactions[x.profile_id] = x.emoji;
  return {
    id: r.id, matchId: r.match_id, senderId: r.sender_id, kind: r.kind, body: r.body,
    ...(r.kind === 'story' ? { story: r.payload as StoryPayload } : { payload: (r.payload as MeetupPayload | null) ?? undefined }), readAt: r.read_at ? ts(r.read_at) : undefined,
    createdAt: ts(r.created_at), reactions,
  };
}

function toThread(r: Row): Thread {
  return {
    id: r.id, channelId: r.channel_id, userId: r.author_id, createdAt: ts(r.created_at), text: r.body,
    replies: [...(r.thread_replies ?? [])].sort((a: Row, b: Row) => ts(a.created_at) - ts(b.created_at))
      .map((x: Row) => ({ id: x.id, userId: x.author_id, text: x.body })),
  };
}

function toMatch(m: Row, me: string): Match {
  return { id: m.id, otherId: m.a_id === me ? m.b_id : m.a_id, context: m.context ?? undefined, source: m.source === 'story' ? 'story' : 'swipe', resortId: m.resort_id ?? undefined, createdAt: ts(m.created_at) };
}

/** Unwraps a Supabase result: returns the data, or throws its error message. */
function check<T = Row[]>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/* ---------------- media upload ---------------- */
const MIME: Record<string, string> = { png: 'image/png', webp: 'image/webp', heic: 'image/heic', mp4: 'video/mp4', mov: 'video/quicktime', jpg: 'image/jpeg' };

/**
 * Uploads a local photo or video to the public "media" bucket under the rider's own
 * folder (<auth id>/<folder>/...), which storage policies require, and returns its URL.
 */
async function upload(uri: string, folder: string, mime?: string): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to upload photos');
  const body = await (await fetch(uri)).arrayBuffer();
  const fromMime = mime ? Object.entries(MIME).find(([, m]) => m === mime)?.[0] : undefined;
  const ext = fromMime ?? uri.match(/\.(png|webp|heic|mp4|mov)(\?|$)/i)?.[1]?.toLowerCase() ?? 'jpg';
  const path = `${user.id}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  check(await supabase.storage.from('media').upload(path, body, { contentType: MIME[ext], upsert: false }));
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

/* ---------------- auth ---------------- */
// Each call that Supabase guards with CAPTCHA gets a fresh token first (undefined when CAPTCHA is off).
export const auth = {
  async signUp(email: string, password: string, name: string) {
    const captchaToken = await captchaToken_();
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name }, captchaToken } });
    if (error) throw new Error(error.message);
    return { needsConfirmation: !data.session };
  },
  async signIn(email: string, password: string) {
    const captchaToken = await captchaToken_();
    const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
    if (error) throw new Error(error.message);
  },
  async signOut() { await supabase.auth.signOut(); },
  /** Browse without an account: a temporary anonymous session that can read but not write. */
  async signInAsGuest() {
    const captchaToken = await captchaToken_();
    const { error } = await supabase.auth.signInAnonymously({ options: { captchaToken } });
    // Keep Supabase's error code (e.g. anonymous_provider_disabled) so the UI can explain it.
    if (error) throw new Error(`${error.code ?? ''} ${error.message}`.trim());
  },
  /** Whether the current session is a guest (anonymous) one. */
  async isGuest() { return !!(await supabase.auth.getUser()).data.user?.is_anonymous; },
  /** Emails a password-reset link that opens `redirectTo` (the app's reset-password screen). */
  async requestReset(email: string, redirectTo: string) {
    const captchaToken = await captchaToken_();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo, captchaToken });
    if (error) throw new Error(error.message);
  },
  /**
   * Signs in from a reset link. Supabase puts the session tokens in the link's
   * #fragment (or an error description if the link expired). Returns whether
   * a session was set.
   */
  async sessionFromLink(url: string) {
    const frag = url.includes('#') ? url.slice(url.indexOf('#') + 1) : url.split('?')[1] ?? '';
    const p = new URLSearchParams(frag);
    const err = p.get('error_description');
    if (err) throw new Error(err.replace(/\+/g, ' '));
    const access_token = p.get('access_token'), refresh_token = p.get('refresh_token');
    if (!access_token || !refresh_token) return false;
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw new Error(error.message);
    return true;
  },
  async updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
  },
  async hasSession() { return !!(await supabase.auth.getSession()).data.session; },
  onChange(cb: (signedIn: boolean) => void) {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => cb(!!session));
    return () => data.subscription.unsubscribe();
  },
};

/* ---------------- load everything for the signed-in rider ---------------- */
/**
 * Fetches everything the app shows in one go (13 queries in parallel) and maps the
 * database rows into the app's types. Called at sign-in and on refresh.
 *  - Guests (anonymous sessions) are hidden from other riders' lists.
 *  - Row level security decides what comes back: e.g. only your own swipes, and only
 *    messages in chats you're part of.
 *  - Large lists are capped (LIMIT) to keep the first load fast.
 */
async function load(): Promise<Snapshot> {
  const meId = check<string | null>(await supabase.rpc('me'));
  if (!meId) throw new Error('Your profile is still being created. Try again in a moment.');

  const [profiles, resorts, members, channels, posts, likes, stories, alerts, threads, events, swipes, matches, days] = await Promise.all([
    supabase.from('profiles').select('*').or(`is_guest.eq.false,id.eq.${meId}`).order('score', { ascending: false }).limit(500),
    supabase.from('resorts').select('*').order('sort'),
    supabase.from('hub_members').select('resort_id, profile_id'),
    supabase.from('channels').select('*').order('sort'),
    supabase.from('posts').select('*, post_comments(id, author_id, body, created_at), post_likes(count)').order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('post_likes').select('post_id').eq('profile_id', meId),
    supabase.from('stories').select('*, resorts(name)').order('sort').order('created_at', { ascending: false }),
    supabase.from('alerts').select('*, resorts(name, state)').order('created_at', { ascending: false }).limit(20),
    supabase.from('threads').select('*, thread_replies(id, author_id, body, created_at)').order('created_at', { ascending: false }).limit(LIMIT),
    supabase.from('events').select('*, event_rsvps(profile_id, status)').order('starts_on'),
    supabase.from('swipes').select('target_id').eq('swiper_id', meId),
    supabase.from('matches').select('*').order('created_at', { ascending: false }),
    supabase.from('ski_days').select('*').eq('profile_id', meId).order('created_at', { ascending: false }).limit(1),
  ]);

  const users: Record<string, User> = {};
  for (const r of check(profiles)) users[r.id] = toUser(r);
  const me = users[meId];

  const memberRows = check(members);
  const joined = new Set(memberRows.filter((m) => m.profile_id === meId).map((m) => m.resort_id as string));
  const memberCount: Record<string, number> = {};
  for (const m of memberRows) memberCount[m.resort_id] = (memberCount[m.resort_id] ?? 0) + 1;
  const hubs = check(resorts).map((r) => toHub(r, joined));
  const hubById = Object.fromEntries(hubs.map((h) => [h.id, h]));

  const liked = new Set(check(likes).map((l) => l.post_id as string));
  const postList: Post[] = check(posts).map((r) => ({
    id: r.id, userId: r.author_id, location: r.location ?? undefined, elevation: r.elevation ?? undefined,
    media: toMedia(r.image), video: r.video ?? undefined, frame: (r.frame as MediaFrame | null) ?? undefined, kind: r.kind ?? undefined, chips: r.chips ?? [],
    likes: r.post_likes?.[0]?.count ?? 0, liked: liked.has(r.id), createdAt: ts(r.created_at), text: r.body, tagged: r.tagged ?? [],
    comments: [...(r.post_comments ?? [])].sort((a: Row, b: Row) => ts(a.created_at) - ts(b.created_at))
      .map((c: Row) => ({ id: c.id, userId: c.author_id, text: c.body })),
  }));

  const swiped = new Set(check(swipes).map((s) => s.target_id as string));
  const matchList = check(matches).map((m) => toMatch(m, meId));
  const matchedWith = new Set(matchList.map((m) => m.otherId));

  // The deck: riders you have not swiped on or matched with, your own region first.
  const myRegion = me.homeResortId ? hubById[me.homeResortId]?.region : undefined;
  const inRegion = (u: User) => Number(!!myRegion && !!u.homeResortId && hubById[u.homeResortId]?.region === myRegion);
  const riders: Rider[] = Object.values(users)
    .filter((u) => u.id !== meId && !swiped.has(u.id) && !matchedWith.has(u.id) && u.level)
    .sort((a, b) => inRegion(b) - inRegion(a) || b.score - a.score)
    .map((u) => {
      const h = u.homeResortId ? hubById[u.homeResortId] : undefined;
      return {
        id: u.id, name: u.name, age: u.age ?? 0, photo: u.photo ?? h?.photo ?? 'cover',
        resort: h ? `${h.name}, ${h.state}` : u.home ?? '', level: u.level as Level, terrain: u.terrain,
        vert: `${kFt(u.season.vertFt)} ft`, days: u.season.days, bio: u.bio ?? '',
      };
    });

  const messages: Record<string, Message[]> = {};
  if (matchList.length) {
    const rows = check(await supabase.from('messages').select('*, message_reactions(profile_id, emoji)')
      .in('match_id', matchList.map((m) => m.id)).order('created_at'));
    for (const r of rows) (messages[r.match_id] ??= []).push(toMessage(r));
  }

  const seedId = (first: string) => Object.values(users).find((u) => u.isSeed && u.name.split(' ')[0].toLowerCase() === first)?.id;
  const day = check(days)[0];
  const ranked = Object.values(users).sort((a, b) => b.score - a.score);
  const top = ranked.slice(0, 10);
  if (!me.isGuest && !top.some((u) => u.id === meId)) top.push(me);

  return {
    me: meId,
    users,
    posts: postList,
    stories: check(stories).map((s) => ({
      id: s.id, userId: s.author_id ?? undefined, resort: s.resorts?.name ?? undefined, cover: s.cover ?? undefined, live: s.live, slides: s.slides ?? [],
    })).filter((s: Story) => s.slides.length > 0 && (!!s.resort || (!!s.userId && !!users[s.userId]))),
    riders,
    alerts: check(alerts).map((a) => ({
      id: a.id, photo: a.image ?? 'cover', userId: a.author_id, stars: a.stars, place: `${a.resorts.name}, ${a.resorts.state}`, text: a.body, createdAt: ts(a.created_at),
    })),
    hubs: hubs.map((h) => ({ ...h, members: memberCount[h.id] ? `${h.members} · ${memberCount[h.id]} on FoPOW` : h.members })),
    channels: check(channels).map((c) => ({ id: c.id, scope: c.scope, region: c.region ?? undefined, resortId: c.resort_id ?? undefined, name: c.name })),
    threads: check(threads).map(toThread),
    events: check(events).map((e) => {
      const rs: Row[] = e.event_rsvps ?? [];
      const mine = rs.find((r) => r.profile_id === meId);
      return {
        id: e.id, date: e.starts_on, title: e.title, subtitle: e.subtitle ?? '', host: e.host_id, kind: e.kind, spots: e.spots,
        going: [e.host_id, ...rs.filter((r) => r.status === 'going' && r.profile_id !== meId && r.profile_id !== e.host_id).map((r) => r.profile_id as string)],
        rsvp: (mine?.status as Rsvp) ?? null,
      };
    }),
    matches: matchList,
    messages,
    // A brand-new rider starts the game layer from zero; seed riders keep the demo progress.
    badges: me.isSeed ? seed.badges : seed.badges.map((b) => ({ ...b, earnedAt: undefined, earnedWhere: undefined, progress: [0, b.progress?.[1] ?? 1] as [number, number] })),
    objectives: me.isSeed ? seed.objectives : seed.objectives.map((o) => ({ ...o, joined: false, progress: [0, o.progress[1]] as [number, number] })),
    scrapbook: me.isSeed ? seed.scrapbook.map((s) => ({ ...s, with: s.with.map(seedId).filter((x): x is string => !!x) })) : [],
    leaders: top.map((u) => ({ userId: u.id, score: u.score, badges: u.badges, vert: kFt(u.season.vertFt) })),
    season: me.season,
    week: me.isSeed ? seed.week : { ...seed.week, streak: 0, points: 0 },
    lastDay: day ? {
      title: day.title, source: day.source, runs: day.runs, up: day.up_m, down: day.down_m, distMi: day.dist_mi,
      seconds: day.seconds, maxMph: day.max_mph, path: day.path ?? [], photo: toMedia(day.photo),
    } : seed.lastDay,
  };
}

/* ---------------- writes ---------------- */
// Each write is one Supabase call (or a database function for multi-step logic such as
// swipe(), open_chat() and mark_read(), which run with the checks built into the database).
export const api = {
  load,

  async createPost(me: string, input: {
    location?: string; resortId?: string; elevation?: string; media?: Media; video?: { uri: string; mime?: string }; frame?: MediaFrame; text: string; tagged: string[]; toStory?: boolean;
  }) {
    let image: string | null = null;
    if (input.media) image = input.media.kind === 'asset' ? input.media.key : await upload(input.media.uri, 'posts');
    const video = input.video ? await upload(input.video.uri, 'posts', input.video.mime ?? 'video/mp4') : null;
    const row = check<Row>(await supabase.from('posts').insert({
      author_id: me, resort_id: input.resortId ?? null, location: input.location || null, elevation: input.elevation ?? null,
      image, video, frame: input.frame ?? null, body: input.text, tagged: input.tagged,
    }).select().single());
    // "Share to your story": the photo becomes a one-slide story that riders can reply to.
    let story: Story | undefined;
    if (input.toStory && image) {
      const slides = [{ image, text: input.text.slice(0, 90) }];
      const s = check<Row>(await supabase.from('stories').insert({ author_id: me, resort_id: null, live: false, slides, sort: 0 }).select('id').single());
      story = { id: s.id as string, userId: me, slides };
    }
    return { id: row.id as string, media: toMedia(image), video: video ?? undefined, createdAt: ts(row.created_at), story };
  },

  async setLike(postId: string, me: string, liked: boolean) {
    if (liked) check(await supabase.from('post_likes').upsert({ post_id: postId, profile_id: me }, { ignoreDuplicates: true }));
    else check(await supabase.from('post_likes').delete().eq('post_id', postId).eq('profile_id', me));
  },

  async addComment(postId: string, me: string, text: string) {
    return check<Row>(await supabase.from('post_comments').insert({ post_id: postId, author_id: me, body: text }).select('id').single()).id as string;
  },

  /** Returns the match when the swipe was mutual. */
  async swipe(me: string, target: string, liked: boolean, superLike = false): Promise<Match | null> {
    const id = check<string | null>(await supabase.rpc('swipe', { target, liked, is_super: superLike }));
    if (!id) return null;
    return toMatch(check<Row>(await supabase.from('matches').select('*').eq('id', id).single()), me);
  },

  async setHubMembership(hubId: string, me: string, joined: boolean) {
    if (joined) check(await supabase.from('hub_members').upsert({ resort_id: hubId, profile_id: me }, { ignoreDuplicates: true }));
    else check(await supabase.from('hub_members').delete().eq('resort_id', hubId).eq('profile_id', me));
  },

  async createThread(channelId: string, me: string, text: string): Promise<Thread> {
    return toThread(check<Row>(await supabase.from('threads').insert({ channel_id: channelId, author_id: me, body: text }).select().single()));
  },

  async reply(threadId: string, me: string, text: string) {
    return check<Row>(await supabase.from('thread_replies').insert({ thread_id: threadId, author_id: me, body: text }).select('id').single()).id as string;
  },

  async rsvp(eventId: string, me: string, value: Rsvp) {
    if (value) check(await supabase.from('event_rsvps').upsert({ event_id: eventId, profile_id: me, status: value }));
    else check(await supabase.from('event_rsvps').delete().eq('event_id', eventId).eq('profile_id', me));
  },

  async saveDay(me: string, day: TrackedDay, resortId?: string) {
    let photo: string | null = null;
    if (day.photo) photo = day.photo.kind === 'asset' ? day.photo.key : await upload(day.photo.uri, 'days');
    check(await supabase.from('ski_days').insert({
      profile_id: me, resort_id: resortId ?? null, title: day.title, source: day.source, runs: day.runs, up_m: day.up, down_m: day.down,
      dist_mi: day.distMi, seconds: Math.round(day.seconds), max_mph: day.maxMph, path: day.path.slice(0, 5000), photo,
    }));
  },

  async sendMessage(matchId: string, me: string, msg: { kind: Message['kind']; body: string; payload?: MeetupPayload | StoryPayload }): Promise<Message> {
    return toMessage(check<Row>(await supabase.from('messages').insert({
      match_id: matchId, sender_id: me, kind: msg.kind, body: msg.body, payload: msg.payload ?? null,
    }).select().single()));
  },

  /** The chat with a rider, created when you reply to one of their stories. */
  async openChat(target: string, storyId?: string): Promise<string> {
    return check<string>(await supabase.rpc('open_chat', { target, story: storyId ?? null }));
  },

  async react(messageId: string, me: string, emoji: string | null) {
    if (emoji) check(await supabase.from('message_reactions').upsert({ message_id: messageId, profile_id: me, emoji }));
    else check(await supabase.from('message_reactions').delete().eq('message_id', messageId).eq('profile_id', me));
  },

  async markRead(matchId: string) {
    check(await supabase.rpc('mark_read', { m: matchId }));
  },

  async updateProfile(patch: { name?: string; bio?: string; home?: string; level?: Level; terrain?: string[]; home_resort_id?: string; status?: string; avatarUri?: string; age?: number }) {
    const { avatarUri, ...rest } = patch;
    const avatar = avatarUri ? await upload(avatarUri, 'avatars') : undefined;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not signed in');
    check(await supabase.from('profiles').update({ ...rest, ...(avatar ? { avatar, photo: avatar } : {}) }).eq('auth_id', user.id));
    return { avatar };
  },

  async getMatch(matchId: string, me: string): Promise<Match | null> {
    const { data } = await supabase.from('matches').select('*').eq('id', matchId).maybeSingle();
    return data ? toMatch(data, me) : null;
  },

  /** Live updates for chats and boards. Returns an unsubscribe function. */
  subscribe(handlers: {
    onMessage(m: Message): void;
    onMessageUpdate(m: Message): void;
    onReaction(r: { messageId: string; profileId: string; emoji: string | null }): void;
    onMatch(matchId: string): void;
    onThread(t: Thread): void;
    onReply(r: { threadId: string; id: string; userId: string; text: string }): void;
  }) {
    const ch: RealtimeChannel = supabase.channel('fopow-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => handlers.onMessage(toMessage(p.new)))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (p) => handlers.onMessageUpdate(toMessage(p.new)))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, (p) => {
        const r = (p.eventType === 'DELETE' ? p.old : p.new) as Row;
        if (r?.message_id) handlers.onReaction({ messageId: r.message_id, profileId: r.profile_id, emoji: p.eventType === 'DELETE' ? null : r.emoji });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, (p) => handlers.onMatch((p.new as Row).id))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'threads' }, (p) => handlers.onThread(toThread(p.new)))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'thread_replies' }, (p) => {
        const r = p.new as Row;
        handlers.onReply({ threadId: r.thread_id, id: r.id, userId: r.author_id, text: r.body });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  },
};

export type FopowApi = typeof api;
