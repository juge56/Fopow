/** Domain types shared by the data layer, the store and the screens. */
import type { ImageRef } from '@/lib/images';
import type { Region } from '@/theme';

export type UserId = string;

/** A photo is either a bundled demo image or a URI picked from the device or uploaded. */
export type Media = { kind: 'asset'; key: ImageRef } | { kind: 'uri'; uri: string };

export type Level = 'Green' | 'Blue' | 'Black' | 'Double Black';

export interface Season {
  days: number;
  vertFt: number;
  distMi: number;
  topMph: number;
  runs: number;
}

export interface User {
  id: UserId;
  name: string;
  /** may be empty: the UI falls back to initials */
  avatar?: ImageRef;
  /** large photo for the crew card */
  photo?: ImageRef;
  cover?: ImageRef;
  home?: string;
  bio?: string;
  sport?: string;
  age?: number;
  level?: Level;
  terrain: string[];
  homeResortId?: string;
  status?: string;
  season: Season;
  score: number;
  badges: number;
  isSeed: boolean;
  /** browsing without an account */
  isGuest: boolean;
}

export interface Comment {
  id: string;
  userId: UserId;
  text: string;
}

/** How a post's photo or video sits in its card (see components/FramedMedia.tsx). */
export interface MediaFrame {
  /** the media's own width and height */
  w: number;
  h: number;
  /** which part stays in view when it fills the card: 0 = left/top, 1 = right/bottom */
  fx: number;
  fy: number;
  /** show the whole thing with bars instead of filling the card */
  fit?: boolean;
}

export interface Post {
  id: string;
  userId: UserId;
  location?: string;
  elevation?: string;
  media?: Media;
  /** video URL (or a local file while uploading); `media` is its poster frame when present */
  video?: string;
  frame?: MediaFrame;
  kind?: string;
  chips: string[];
  likes: number;
  liked: boolean;
  createdAt: number;
  text: string;
  comments: Comment[];
  tagged: UserId[];
}

export interface StorySlide {
  image: ImageRef;
  text: string;
  report?: string[];
}

export interface Story {
  id: string;
  userId?: UserId;
  resort?: string;
  cover?: ImageRef;
  live?: boolean;
  slides: StorySlide[];
}

/** Someone on the crew deck. */
export interface Rider {
  id: UserId;
  name: string;
  age: number;
  photo: ImageRef;
  resort: string;
  level: Level;
  terrain: string[];
  vert: string;
  days: number;
  bio: string;
}

export type LiftStatus = 'open' | 'hold' | 'closed';

export interface Thread {
  id: string;
  channelId: string;
  userId: UserId;
  createdAt: number;
  text: string;
  replies: Comment[];
}

/** A resort. Every resort is also a hub with its own discussion channel. */
export interface Hub {
  id: string;
  name: string;
  state: string;
  region: Region;
  lat: number;
  lon: number;
  summitFt?: number;
  photo: ImageRef;
  tempF?: number;
  forecast: ('snow' | 'sun' | 'cloud')[];
  members: string;
  newSnow: string;
  base: string;
  temp: string;
  joined: boolean;
  lifts: { name: string; status: LiftStatus }[];
  /** the resort's own board channel */
  channelId: string;
}

export interface Channel {
  id: string;
  scope: 'general' | 'region' | 'resort';
  region?: Region;
  resortId?: string;
  name: string;
}

export interface Alert {
  id: string;
  photo: ImageRef;
  userId: UserId;
  stars: number;
  place: string;
  text: string;
  createdAt: number;
}

export type Rsvp = 'going' | 'maybe' | null;

export interface TripEvent {
  id: string;
  date: string; // ISO date
  title: string;
  subtitle: string;
  host: UserId;
  going: UserId[];
  spots: number;
  kind: 'carpool' | 'meetup' | 'trip';
  rsvp: Rsvp;
}

/** A mutual yes on the crew deck: the basis for a conversation. */
export interface Match {
  id: string;
  otherId: UserId;
  /** what sparked it, e.g. "You both ride powder" */
  context?: string;
  /** how the chat started: a mutual swipe, or a reply to a story */
  source?: 'swipe' | 'story';
  resortId?: string;
  createdAt: number;
}

export interface MeetupPayload {
  place: string;
  resortId?: string;
  when: string;
}

/** A reply to a story: which story, and the slide it was sent from. */
export interface StoryPayload {
  storyId: string;
  image: ImageRef;
  caption?: string;
}

export interface Message {
  id: string;
  matchId: string;
  senderId: UserId;
  kind: 'text' | 'meetup' | 'story';
  body: string;
  payload?: MeetupPayload;
  /** set when kind is 'story' */
  story?: StoryPayload;
  readAt?: number;
  createdAt: number;
  /** emoji per reacting user */
  reactions: Record<UserId, string>;
}

export type BadgeTier = 'gold' | 'silver' | 'bronze';

export interface Badge {
  id: string;
  icon: string;
  name: string;
  tier: BadgeTier;
  description: string;
  points: number;
  earnedAt?: string;
  earnedWhere?: string;
  progress?: [number, number];
}

export interface Objective {
  id: string;
  icon: string;
  name: string;
  description: string;
  reward: string;
  progress: [number, number];
  endsIn: string;
  joined: boolean;
}

export interface ScrapbookEntry {
  id: string;
  photo: ImageRef;
  date: string;
  place: string;
  title: string;
  note: string;
  stats: string[];
  with: UserId[];
}

export interface LeaderRow {
  userId: UserId;
  score: number;
  badges: number;
  vert: string;
}

/** The current weekly challenge cycle. */
export interface Week {
  number: number;
  daysLeft: number;
  /** consecutive weeks with at least one completed challenge */
  streak: number;
  points: number;
}

export interface TrackedDay {
  title: string;
  source: string;
  runs: number;
  /** meters */
  up: number;
  /** meters */
  down: number;
  distMi: number;
  seconds: number;
  maxMph: number;
  path: [number, number][];
  photo?: Media;
}
