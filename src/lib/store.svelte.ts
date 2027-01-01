// Gemeinsamer App-Zustand.
import type { ModuleId } from './cards';
import type { Badge, Profile, SessionStats, SpeedResult } from './game';
import { saveProfile } from './storage';

export type Screen = 'profiles' | 'home' | 'train' | 'result' | 'badges' | 'settings';

export interface LastResult {
  stats: SessionStats;
  badges: Badge[];
  levelBefore: number;
  levelAfter: number;
  usedJoker: boolean;
  speed: SpeedResult | null;
  /** Zielzeit in Sekunden vor und nach dem Level-Up, sonst null */
  targetChange: null | { from: number; to: number };
  challengeDone: boolean;
}

export const app = $state({
  screen: 'profiles' as Screen,
  profiles: [] as Profile[],
  profile: null as Profile | null,
  module: 'mal' as ModuleId,
  bonus: false,
  challenge: false,
  lastResult: null as null | LastResult,
});

export async function persist() {
  if (app.profile) await saveProfile($state.snapshot(app.profile));
}
