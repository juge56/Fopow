/**
 * Demo game content (badges, objectives, scrapbook, weekly cycle). People, posts,
 * resorts and chats live in Supabase; these stay local until the game rules move
 * to the server. Scrapbook "with" entries are seed riders' first names.
 */
import type { Badge, Objective, ScrapbookEntry, TrackedDay, Week } from './types';

export const badges: Badge[] = [
  { id: 'goggles', icon: 'goggles', name: 'Goggle Tan', tier: 'gold', description: 'Log 30 days on snow in a single season.', points: 150, earnedAt: 'Mar 2, 2026', earnedWhere: 'Arapahoe Basin, CO' },
  { id: 'wing', icon: 'wing', name: 'Air Time', tier: 'silver', description: 'Land 10 jumps in a terrain park.', points: 100, earnedAt: 'Feb 14, 2026', earnedWhere: 'Copper Mountain, CO' },
  { id: 'gondola', icon: 'gondola', name: 'Gondola Rider', tier: 'bronze', description: 'Ride 25 gondola laps.', points: 50, earnedAt: 'Jan 20, 2026', earnedWhere: 'Killington, VT' },
  { id: 'updown', icon: 'updown', name: 'Vert Crusher', tier: 'gold', description: 'Ski 200,000 vertical feet in a season.', points: 150, earnedAt: 'Mar 9, 2026', earnedWhere: 'Vail, CO' },
  { id: 'park', icon: 'park', name: 'Park Rat', tier: 'gold', description: 'Take 50 terrain park laps in one week.', points: 150, progress: [32, 50] },
  { id: 'shack', icon: 'shack', name: 'Shack Hunter', tier: 'silver', description: 'Find the Hidden Shack at Jackson Hole.', points: 100, progress: [0, 1] },
  { id: 'summit', icon: 'summit', name: 'Summit Club', tier: 'silver', description: 'Stand on the summit of 5 different resorts.', points: 100, progress: [3, 5] },
  { id: 'speed', icon: 'speed', name: 'Speed Demon', tier: 'gold', description: 'Hit 60 mph on a tracked run.', points: 150, progress: [52, 60] },
  { id: 'chair', icon: 'chair', name: 'First Chair', tier: 'bronze', description: 'Be on the first chair of the day 10 times.', points: 50, progress: [6, 10] },
  { id: 'crewday', icon: 'crew', name: 'Crew Day', tier: 'bronze', description: 'Track a day with 5 friends.', points: 50, progress: [2, 5] },
  { id: 'powder', icon: 'snow', name: 'Powder Hound', tier: 'gold', description: 'Ski 10 powder days of 8 inches or more.', points: 150, progress: [7, 10] },
  { id: 'century', icon: 'star', name: 'Century', tier: 'gold', description: 'Reach 100 lifetime days on snow.', points: 300, progress: [84, 100] },
];

export const objectives: Objective[] = [
  { id: 'o1', icon: 'park', name: 'Park Rat', description: 'Take 50 laps within terrain park runs on any qualifying mountain by Sunday evening.', reward: 'Limited edition Park Rat badge', progress: [32, 50], endsIn: '4 days left', joined: true },
  { id: 'o2', icon: 'updown', name: 'Mogul Master', description: 'Complete 2 mogul runs on any qualifying mountain by Sunday.', reward: '25% off a hot chocolate at participating lodges', progress: [1, 2], endsIn: '4 days left', joined: true },
  { id: 'o3', icon: 'chair', name: 'Early Bird', description: 'Catch first chair on 3 days this week.', reward: '150 season points', progress: [1, 3], endsIn: '4 days left', joined: false },
  { id: 'o4', icon: 'summit', name: 'Vert Week', description: 'Ski 25,000 vertical feet this week.', reward: '300 season points', progress: [13547, 25000], endsIn: '4 days left', joined: false },
  { id: 'o5', icon: 'crew', name: 'Crew Up', description: 'Track a day with 3 friends from your crew.', reward: 'Progress toward the Crew Day badge', progress: [0, 3], endsIn: '11 days left', joined: false },
  { id: 'o6', icon: 'map', name: 'Explorer', description: 'Track a day at a resort you have never visited.', reward: '200 season points', progress: [0, 1], endsIn: '18 days left', joined: false },
];

export const scrapbook: ScrapbookEntry[] = [
  { id: 'sb1', photo: 'g1', date: 'Feb 8, 2026', place: 'Winter Park, CO', title: 'Tree laps with the old crew',
    note: 'Eight inches overnight. We spent the whole morning in the trees off Eagle Wind and nobody wanted to stop for lunch.', stats: ['11 runs', '12,400 ft', '38 mph top'], with: ['dave', 'bill'] },
  { id: 'sb2', photo: 'g2', date: 'Jan 25, 2026', place: 'Vail, CO', title: 'Sending it off the cornice',
    note: 'Bluebird day in the Back Bowls. Derrick talked me into the drop and I’m glad he did.', stats: ['14 runs', '16,900 ft', '52 mph top'], with: ['derrick'] },
  { id: 'sb3', photo: 'g3', date: 'Jan 11, 2026', place: 'Copper Mountain, CO', title: 'Skis vs. board',
    note: 'Raced Gina top to bottom three times. She won two. We are not talking about it.', stats: ['17 runs', '15,200 ft', '44 mph top'], with: ['gina'] },
  { id: 'sb4', photo: 'g4', date: 'Dec 20, 2025', place: 'Jackson Hole, WY', title: 'First big air of the season',
    note: 'Opening weekend off the tram. Cold, clear, and the landing was softer than it looked.', stats: ['9 runs', '18,300 ft', '41 mph top'], with: ['mitch'] },
];

export const week: Week = { number: 7, daysLeft: 4, streak: 3, points: 420 };

export const lastDay: TrackedDay = {
  title: 'Killington Resort, VT', source: 'Sample day', runs: 13, up: 4331, down: 4129, distMi: 27.18, seconds: 20964, maxMph: 35.1,
  path: [], photo: { kind: 'asset', key: 'g1' },
};

