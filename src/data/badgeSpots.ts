/**
 * FoPOW badge spots: real places on the mountain where riders can earn a badge.
 * Shown as gold stars on the Map tab, keyed by resort id.
 */
import type { ImageKey } from '@/lib/images';

export interface BadgeSpot {
  id: string;
  /** name */
  n: string;
  lat: number;
  lon: number;
  photo: ImageKey;
  /** short kind line, e.g. "Summit · 10,450 ft" */
  type: string;
  /** badge id from data/seed.ts */
  badge: string;
  bio: string;
}

export const badgeSpots: Record<string, BadgeSpot[]> = {
  jackson: [
    { id: 'shack', n: 'Hidden Shack', lat: 43.5902, lon: -110.8597, photo: 'shack', type: 'Backcountry hut', badge: 'shack',
      bio: 'Tucked high in the peaks between Main Vein and Fair Play. A sturdy wooden hut with a sloping roof that blends right into the alpine terrain.' },
    { id: 'corbets', n: 'Corbet’s Couloir', lat: 43.5959, lon: -110.8686, photo: 'g4', type: 'Double black · Expert only', badge: 'wing',
      bio: 'One of the most famous lines in North America. A mandatory drop into a narrow, steep chute. Check conditions with ski patrol before you go.' },
    { id: 'summit', n: 'Rendezvous Summit', lat: 43.5971, lon: -110.8711, photo: 'p_dave', type: 'Summit · 10,450 ft', badge: 'summit',
      bio: 'Top of the Aerial Tram with views across Jackson Hole and the Tetons. Ride to the top to collect the Summit badge.' },
    { id: 'village', n: 'Teton Village', lat: 43.5858, lon: -110.8312, photo: 'p_derrick', type: 'Base area', badge: 'goggles',
      bio: 'Base village with rentals, lessons, food and après. Meet your crew here before first chair.' },
  ],
  aspen: [
    { id: 'cirque', n: 'Cirque Summit', lat: 39.16003, lon: -106.96467, photo: 'g4', type: 'Summit · 12,510 ft', badge: 'summit',
      bio: 'Top of the Cirque Poma, the highest lift-served point at Snowmass. The Cirque Headwall drops away below. Stand here to count it toward the Summit Club badge.' },
    { id: 'hanging', n: 'Hanging Valley', lat: 39.17755, lon: -106.94927, photo: 'g2', type: 'Expert terrain', badge: 'powder',
      bio: 'Steep glades and chutes that hold powder long after a storm. Experts only, and always ride it with a partner.' },
    { id: 'elkcamp', n: 'Elk Camp', lat: 39.18742, lon: -106.93554, photo: 'b_gondola', type: 'Gondola · mountain restaurant', badge: 'gondola',
      bio: 'Top of the Elk Camp Gondola, with a lodge and wide cruisers below. An easy place to regroup the crew.' },
    { id: 'snowmassvillage', n: 'Snowmass Base Village', lat: 39.2071, lon: -106.9515, photo: 'p_derrick', type: 'Base area', badge: 'goggles',
      bio: 'Rentals, lessons, food and après at the foot of the Village Express. Meet your crew here before first chair.' },
  ],
};
