// Gemeinsamer App-Zustand.
import type { ModuleId } from './cards';
import type { Badge, Profile, SessionStats } from './game';
import { saveProfile } from './storage';

export type Screen = 'profiles' | 'home' | 'train' | 'result' | 'badges' | 'settings';

export const app = $state({
  screen: 'profiles' as Screen,
  profiles: [] as Profile[],
  profile: null as Profile | null,
  module: 'mal' as ModuleId,
  bonus: false,
  lastResult: null as null | {
    stats: SessionStats;
    badges: Badge[];
    levelBefore: number;
    levelAfter: number;
    usedJoker: boolean;
  },
});

export async function persist() {
  if (app.profile) await saveProfile($state.snapshot(app.profile));
}
