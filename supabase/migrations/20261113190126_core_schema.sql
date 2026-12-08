-- ============ resorts (also the resort hubs) ============
create table public.resorts (
  id text primary key,
  name text not null,
  state text not null,
  region text not null check (region in ('northeast','southeast','midwest','rockies','southwest','pnw','california','canada')),
  lat double precision not null,
  lon double precision not null,
  summit_ft int,
  photo text,
  temp_f int,
  new_snow_in int default 0,
  base_in int default 0,
  forecast text[] not null default '{}',
  members_label text,
  lifts jsonb not null default '[]',
  sort int not null default 100
);

-- ============ profiles ============
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  avatar text,
  cover text,
  photo text,
  home text,
  bio text check (char_length(bio) <= 400),
  sport text,
  age int check (age between 13 and 100),
  home_resort_id text references public.resorts(id),
  level text check (level in ('Green','Blue','Black','Double Black')),
  terrain text[] not null default '{}',
  status text,
  season_days int not null default 0,
  season_vert_ft int not null default 0,
  season_dist_mi numeric(8,2) not null default 0,
  season_top_mph int not null default 0,
  season_runs int not null default 0,
  score int not null default 0,
  badges_count int not null default 0,
  is_seed boolean not null default false,
  auto_like boolean not null default false,
  last_active timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.profiles (score desc);

-- the signed-in user's profile id
create or replace function public.me() returns uuid
language sql stable security definer set search_path = '' as
$$ select id from public.profiles where auth_id = (select auth.uid()) $$;

-- ============ feed ============
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  resort_id text references public.resorts(id),
  location text,
  elevation text,
  image text,
  kind text,
  chips text[] not null default '{}',
  body text not null default '' check (char_length(body) <= 280),
  tagged uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.posts (created_at desc);
create index on public.posts (author_id);

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);
create index on public.post_likes (profile_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on public.post_comments (post_id, created_at);
create index on public.post_comments (author_id);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete cascade,
  resort_id text references public.resorts(id),
  cover text,
  live boolean not null default false,
  slides jsonb not null default '[]',
  sort int not null default 100,
  created_at timestamptz not null default now()
);
create index on public.stories (author_id);
create index on public.stories (resort_id);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  resort_id text not null references public.resorts(id),
  image text,
  stars int not null default 5 check (stars between 1 and 5),
  body text not null,
  created_at timestamptz not null default now()
);
create index on public.alerts (author_id);
create index on public.alerts (resort_id);

-- ============ hubs, board channels, threads ============
create table public.hub_members (
  resort_id text not null references public.resorts(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  primary key (resort_id, profile_id)
);
create index on public.hub_members (profile_id);

create table public.channels (
  id text primary key,
  scope text not null check (scope in ('general','region','resort')),
  region text,
  resort_id text references public.resorts(id) on delete cascade,
  name text not null,
  sort int not null default 100
);
create index on public.channels (resort_id);

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null references public.channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.threads (channel_id, created_at desc);
create index on public.threads (author_id);

create table public.thread_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.thread_replies (thread_id, created_at);
create index on public.thread_replies (author_id);

-- ============ trips & events ============
create table public.events (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  resort_id text references public.resorts(id),
  title text not null,
  subtitle text,
  starts_on date not null,
  kind text not null check (kind in ('carpool','meetup','trip')),
  spots int not null default 0 check (spots >= 0),
  created_at timestamptz not null default now()
);
create index on public.events (host_id);
create index on public.events (resort_id);

create table public.event_rsvps (
  event_id uuid not null references public.events(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('going','maybe')),
  primary key (event_id, profile_id)
);
create index on public.event_rsvps (profile_id);

-- ============ crew: swipes, matches, messages ============
create table public.swipes (
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  liked boolean not null,
  super boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (swiper_id, target_id),
  check (swiper_id <> target_id)
);
create index on public.swipes (target_id);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  a_id uuid not null references public.profiles(id) on delete cascade,
  b_id uuid not null references public.profiles(id) on delete cascade,
  context text,
  resort_id text references public.resorts(id),
  created_at timestamptz not null default now(),
  check (a_id < b_id),
  unique (a_id, b_id)
);
create index on public.matches (b_id);
create index on public.matches (resort_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','meetup')),
  body text not null default '' check (char_length(body) <= 1000),
  payload jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.messages (match_id, created_at);
create index on public.messages (sender_id);

create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  primary key (message_id, profile_id)
);
create index on public.message_reactions (profile_id);

-- ============ day tracking ============
create table public.ski_days (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  resort_id text references public.resorts(id),
  title text not null,
  source text not null,
  runs int not null default 0,
  up_m double precision not null default 0,
  down_m double precision not null default 0,
  dist_mi double precision not null default 0,
  seconds int not null default 0,
  max_mph double precision not null default 0,
  path jsonb not null default '[]',
  photo text,
  created_at timestamptz not null default now()
);
create index on public.ski_days (profile_id, created_at desc);
create index on public.ski_days (resort_id);

create or replace function public.is_match_member(m uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.matches where id = m and public.me() in (a_id, b_id)) $$;
