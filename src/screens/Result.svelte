<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../lib/store.svelte';
  import { levelOf } from '../lib/game';
  import { formatSec } from '../lib/session';
  import { confetti, rain } from '../lib/fx';
  import { say, sfxFanfare, sfxLevelUp } from '../lib/audio';

  const r = app.lastResult!;
  const p = app.profile!;
  const s = r.stats;
  const pct = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
  const stars = pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 50 ? 1 : 0;
  const verdict = ['Weiter üben!', 'Gut gemacht!', 'Stark!', 'PERFEKT!'][stars];
  // Tempo wird nur mit sich selbst verglichen, nie mit anderen Kindern.
  const sp = r.speed;
  const speedLine = !sp
    ? ''
    : sp.record
      ? 'Neuer persönlicher Rekord!'
      : sp.deltaMs === null
        ? 'Das ist dein erster Messwert in dieser Übung.'
        : sp.deltaMs > 0
          ? `${formatSec(sp.deltaMs)} s schneller als beim letzten Mal`
          : sp.deltaMs < 0
            ? `${formatSec(-sp.deltaMs)} s langsamer als beim letzten Mal`
            : 'Genauso schnell wie beim letzten Mal';

  onMount(() => {
    sfxFanfare();
    say(verdict);
    confetti(innerWidth / 2, innerHeight / 3, 120, 16);
    if (r.levelAfter > r.levelBefore) setTimeout(() => (sfxLevelUp(), rain(['🌟', '🏆', '⬆️'])), 700);
    if (r.badges.length) setTimeout(() => rain(r.badges.map((b) => b.emoji)), 1200);
  });
</script>

<div class="wrap">
  <div class="stars">
    {#each [1, 2, 3] as n}
      <span class:on={n <= stars} style:animation-delay="{n * 0.25}s">★</span>
    {/each}
  </div>
  <h1>{verdict}</h1>

  <div class="stats">
    <div class="panel"><b>{s.correct}/{s.answered}</b><small>richtig</small></div>
    <div class="panel"><b>{s.maxCombo}</b><small>beste Combo</small></div>
    <div class="panel"><b>+{s.xp}</b><small>XP</small></div>
    <div class="panel"><b>🔥 {p.streak}</b><small>Tage in Folge</small></div>
  </div>

  {#if sp}
    <div class="panel speed">
      <h2>⏱️ Tempo: Ø {formatSec(sp.avgMs)} s</h2>
      <p>{speedLine}</p>
    </div>
  {/if}

  {#if r.challengeDone}
    <p class="note">🏁 Tagesziel geschafft!</p>
  {/if}

  {#if r.targetChange}
    <p class="note">🎯 Zielzeit angepasst: {formatSec(r.targetChange.from * 1000)} s → {formatSec(r.targetChange.to * 1000)} s</p>
  {/if}

  {#if r.usedJoker}
    <p class="note">🃏 Dein Wochen-Joker hat deine Serie gerettet!</p>
  {/if}

  {#if r.levelAfter > r.levelBefore}
    <div class="panel levelup">
      <h2>⬆️ LEVEL {r.levelAfter}!</h2>
      <p>Du bist jetzt <b>{levelOf(p.xp).title}</b></p>
    </div>
  {/if}

  {#if r.badges.length}
    <div class="panel">
      <h2>Neue Abzeichen</h2>
      <div class="badges">
        {#each r.badges as b}
          <div class="badge"><span>{b.emoji}</span><b>{b.name}</b><small>{b.desc}</small></div>
        {/each}
      </div>
    </div>
  {/if}

  <button class="btn" onclick={() => (app.screen = 'home')}>Weiter</button>
</div>

<style>
  .wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.2rem;
    padding: 2rem 1rem;
    text-align: center;
  }
  .stars {
    font-size: 5rem;
    display: flex;
    gap: 0.5rem;
  }
  .stars span {
    color: rgba(255, 255, 255, 0.15);
    animation: pop 0.5s both;
  }
  .stars span.on {
    color: var(--gold);
    text-shadow: 0 0 20px var(--gold);
  }
  @keyframes pop {
    from {
      transform: scale(0) rotate(-180deg);
    }
  }
  h1 {
    font-size: 3rem;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(120px, 1fr));
    gap: 0.8rem;
  }
  @media (max-width: 600px) {
    .stats {
      grid-template-columns: repeat(2, 1fr);
    }
  }
  .stats .panel {
    display: flex;
    flex-direction: column;
  }
  .stats b {
    font-size: 2rem;
  }
  small {
    color: var(--muted);
  }
  .levelup {
    border: 4px solid var(--gold);
  }
  .speed p {
    margin: 0.3rem 0 0;
  }
  .speed h2 {
    margin: 0;
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    justify-content: center;
    margin-top: 0.8rem;
  }
  .badge {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 140px;
  }
  .badge span {
    font-size: 3rem;
  }
</style>
