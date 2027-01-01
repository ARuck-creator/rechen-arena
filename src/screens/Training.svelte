<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { app, persist } from '../lib/store.svelte';
  import { CARD_BY_ID, cardsOf, moduleInfo, type ModuleId, type Task } from '../lib/cards';
  import { answer, pickSession, shuffle, today } from '../lib/leitner';
  import {
    awardBadges,
    comboMultiplier,
    levelOf,
    MIN_SPEED_SAMPLES,
    recordSpeed,
    tuneTarget,
    updateStreak,
    xpFor,
    type SessionStats,
  } from '../lib/game';
  import { CHALLENGE_MINUTES, CHALLENGE_ORDER, formatClock, freeSlot, spreadAnswers } from '../lib/session';
  import { say, sfxBoom, sfxCorrect, sfxFanfare, sfxLevelUp, sfxWrong } from '../lib/audio';
  import { confetti, emojiBurst, rain, shake } from '../lib/fx';
  import Keypad from '../components/Keypad.svelte';

  interface Item {
    cardId: string;
    module: ModuleId;
    /** Nummer der Stufe (bei der Tages-Challenge die Übungsart, sonst 0) */
    stage: number;
    task: Task;
    repeat: boolean;
  }

  const p = app.profile!;
  const day = today();
  const challenge = app.challenge;
  const bonus = app.bonus;
  const modules: ModuleId[] = challenge ? CHALLENGE_ORDER : [app.module];
  const stageModules: ModuleId[] = [];
  const built: Item[] = [];

  // Aufgaben je Übungsart. Gleiche Ergebnisse stehen nicht direkt hintereinander.
  for (const m of modules) {
    const ordered = cardsOf(m).map((c) => c.id);
    const ids = bonus
      ? shuffle(ordered.filter((id) => p.cards[id])).slice(0, 15)
      : shuffle(pickSession(ordered, p.cards, day));
    if (!ids.length) continue;
    const stage = stageModules.length;
    stageModules.push(m);
    const made: Item[] = ids.map((id) => ({
      cardId: id,
      module: m,
      stage,
      task: CARD_BY_ID.get(id)!.make(),
      repeat: false,
    }));
    built.push(...spreadAnswers(made, (i) => i.task.answer));
  }

  const firstCount = built.length;
  let queue = $state<Item[]>(built);
  let idx = $state(0);
  let input = $state('');
  let combo = $state(0);
  let feedback = $state<null | 'wrong'>(null);
  let banner = $state<{ text: string; key: number } | null>(null);
  let cardMs = $state(0);
  let sessionMs = $state(0);
  let goalReached = $state(false);
  let shownAt = performance.now();
  const startedAt = performance.now();
  let raf = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let locked = false;
  let finished = false;
  const levelBefore = levelOf(p.xp).level;
  const stats: SessionStats = {
    module: challenge ? 'challenge' : bonus ? 'bonus' : app.module,
    answered: 0,
    correct: 0,
    maxCombo: 0,
    xp: 0,
  };
  /** Richtige Antworten dieser Übung: Zeit in ms und Faktor des Moduls */
  const samples: { ms: number; factor: number }[] = [];
  let taskEl: HTMLDivElement | undefined = $state();
  let bannerEl: HTMLDivElement | undefined = $state();

  const goalMs = CHALLENGE_MINUTES * 60000;
  const item = $derived(queue[idx]);
  const parts = $derived(item ? item.task.text.split('?') : []);
  const done = $derived(queue.slice(0, idx).filter((q) => !q.repeat).length);
  const targetOf = (it: Item) => p.settings.targetSec * moduleInfo(it.module).timeFactor * 1000;
  const timeLeft = $derived(item ? Math.max(0, 1 - cardMs / targetOf(item)) : 0);
  const stageName = $derived(item ? moduleInfo(item.module).name : '');

  const PHRASES: Record<number, string> = {
    5: 'Gut so!',
    10: 'Unglaublich!',
    15: 'Mathe-Monster!',
    20: 'Nicht zu stoppen!',
    25: 'Rechen-Vulkan!',
    30: 'Legendär!',
    40: 'Gottgleich!',
    50: 'Universums-Rekord!',
  };

  function tick() {
    const now = performance.now();
    cardMs = now - shownAt;
    sessionMs = now - startedAt;
    if (challenge && !goalReached && sessionMs >= goalMs) {
      goalReached = true;
      showBanner('🏁 Tagesziel geschafft! Du darfst weitermachen.');
    }
    raf = requestAnimationFrame(tick);
  }
  onMount(() => {
    shownAt = performance.now();
    raf = requestAnimationFrame(tick);
  });
  onDestroy(() => {
    cancelAnimationFrame(raf);
    clearTimeout(pending);
  });

  /** Meldung in eigener Zeile über der Rechnung, nie darüber. */
  function showBanner(text: string) {
    banner = { text, key: Math.random() };
  }

  function announceLevel(level: number) {
    showBanner(`LEVEL ${level}! ${levelOf(p.xp).title}`);
    sfxLevelUp();
    say(`Level ${level}!`);
    rain(['⬆️', '🌟', '🏆']);
  }

  function origin() {
    // Konfetti startet über der Meldungszeile, nicht über der Rechnung.
    const r = (bannerEl ?? taskEl)?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 3];
  }

  function press(k: string) {
    if (locked || finished || !item) return;
    if (k === 'del') {
      input = input.slice(0, -1);
      return;
    }
    if (input.length >= 3) return;
    input += k;
    if (input.length >= String(item.task.answer).length) check();
  }

  function check() {
    const it = item;
    const ms = performance.now() - shownAt;
    const correct = Number(input) === it.task.answer;
    const fast = ms <= targetOf(it);
    const lvlBefore = levelOf(p.xp).level;

    if (!it.repeat) {
      stats.answered++;
      p.stats.answered++;
      if (!bonus) p.cards[it.cardId] = answer(p.cards[it.cardId], correct, fast, day);
    }

    if (correct) {
      if (!it.repeat) samples.push({ ms, factor: moduleInfo(it.module).timeFactor });
      combo++;
      const gain = xpFor(true, fast, combo);
      p.xp += gain;
      stats.xp += gain;
      if (!it.repeat) {
        stats.correct++;
        p.stats.correct++;
      }
      stats.maxCombo = Math.max(stats.maxCombo, combo);
      p.stats.bestCombo = Math.max(p.stats.bestCombo, combo);
      sfxCorrect(combo);
      const [x, y] = origin();
      confetti(x, y, 25 + combo * 3, 8 + Math.min(combo, 20) / 2);
      if (fast) emojiBurst(['⚡'], x, y, 3, 8);

      if (PHRASES[combo] || (combo > 50 && combo % 10 === 0)) {
        const text = PHRASES[combo] ?? 'Wahnsinn!';
        showBanner(`${combo}er-COMBO! ${text}`);
        say(text);
        sfxFanfare();
        if (combo >= 25) {
          sfxBoom();
          shake('gross');
          emojiBurst(['💥', '🔥', '⭐', '🤯'], x, y, 40, 22);
        } else {
          emojiBurst(['⭐', '✨', '🎉'], x, y, 16, 14);
        }
        if (combo >= 50) rain(['🦄', '🌈', '💎', '👑', '🚀']);
      }
    } else {
      combo = 0;
      feedback = 'wrong';
      sfxWrong();
      shake('klein');
      // Falsche Aufgabe kommt nach drei anderen noch einmal, nicht direkt neben einer gleichen Lösung.
      const again: Item = { cardId: it.cardId, module: it.module, stage: it.stage, task: it.task, repeat: true };
      const at = freeSlot(
        queue.map((q) => q.task.answer),
        idx + 4,
        it.task.answer,
      );
      queue.splice(at, 0, again);
    }

    const lvlAfter = levelOf(p.xp).level;
    if (lvlAfter > lvlBefore) announceLevel(lvlAfter);

    void persist();
    if (correct) {
      // Richtig: sofort die nächste Karte, ohne Sperre.
      advance();
    } else {
      // Falsch: kurz gesperrt, damit die Lösung zu sehen ist. Danach geht es weiter.
      locked = true;
      pending = setTimeout(advance, 1600);
    }
  }

  function advance() {
    if (finished) return;
    feedback = null;
    input = '';
    idx++;
    locked = false;
    shownAt = performance.now();
    if (idx >= queue.length) void finish();
  }

  async function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(pending);
    cancelAnimationFrame(raf);

    let usedJoker = false;
    if (stats.answered > 0) {
      p.stats.sessions++;
      usedJoker = updateStreak(p, day);
    }

    const levelAfter = levelOf(p.xp).level;
    const speed = recordSpeed(
      p,
      challenge ? 'challenge' : app.module,
      samples.map((s) => s.ms),
    );

    // Level-Up: Zielzeit auf gemessene Zeit + 10 % setzen (in beide Richtungen).
    let targetChange: null | { from: number; to: number } = null;
    if (levelAfter > levelBefore && samples.length >= MIN_SPEED_SAMPLES) {
      const from = p.settings.targetSec;
      const normAvg = samples.reduce((sum, s) => sum + s.ms / s.factor, 0) / samples.length;
      p.settings.targetSec = tuneTarget(normAvg);
      if (p.settings.targetSec !== from) targetChange = { from, to: p.settings.targetSec };
    }

    const challengeDone = challenge && stats.answered > 0 && (goalReached || idx >= queue.length);
    if (challengeDone && p.challengeDay !== day) {
      p.challengeDay = day;
      p.challenges++;
    }

    const badges = awardBadges(p, day, stats);
    await persist();
    app.lastResult = {
      stats,
      badges,
      levelBefore,
      levelAfter,
      usedJoker,
      speed: speed.counted ? speed : null,
      targetChange,
      challengeDone: !!challengeDone,
    };
    app.screen = 'result';
  }

  function quit() {
    if (stats.answered > 0) void finish();
    else {
      finished = true;
      clearTimeout(pending);
      app.screen = 'home';
    }
  }

  function onKey(e: KeyboardEvent) {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  }

  function startBonus() {
    app.bonus = true;
    app.challenge = false;
    app.screen = 'home';
    setTimeout(() => (app.screen = 'train'));
  }
</script>

<svelte:window onkeydown={onKey} />

{#if queue.length === 0}
  <div class="empty">
    <div class="big">🏖️</div>
    <h2>Für heute alles geschafft!</h2>
    <p>
      {challenge
        ? 'In der Tages-Challenge ist gerade nichts fällig. Morgen geht’s weiter.'
        : `Im Modul „${moduleInfo(app.module).name}“ ist gerade keine Karte fällig. Morgen geht's weiter.`}
    </p>
    <div class="row">
      <button class="btn ghost" onclick={() => (app.screen = 'home')}>Zurück</button>
      {#if !challenge && cardsOf(app.module).some((c) => p.cards[c.id])}
        <button class="btn" onclick={startBonus}>🎮 Bonusrunde (nur XP)</button>
      {/if}
    </div>
  </div>
{:else if item}
  <div class="train" class:fire={combo >= 10} class:inferno={combo >= 25}>
    <div class="bar">
      <button class="x" onclick={quit} aria-label="Beenden">✕</button>
      <div class="progress"><div style:width="{(done / firstCount) * 100}%"></div></div>
      <span class="count">{Math.min(done + 1, firstCount)}/{firstCount}</span>
    </div>

    <div class="meta">
      <span>{challenge ? `Stufe ${item.stage + 1}/${stageModules.length} · ${stageName}` : stageName}</span>
      {#if challenge}
        <span class:goal={goalReached}>⏱ {formatClock(sessionMs)} / {CHALLENGE_MINUTES}:00</span>
      {/if}
    </div>

    <div class="combo" class:hot={combo >= 5}>
      {#if combo > 1}
        <b>{combo}</b> COMBO <span class="mult">×{comboMultiplier(combo)}</span>
      {:else}
        &nbsp;
      {/if}
    </div>

    <div class="banner-slot" bind:this={bannerEl}>
      {#if banner}
        {#key banner.key}
          <div class="banner">{banner.text}</div>
        {/key}
      {/if}
    </div>

    <div class="task" bind:this={taskEl} class:wrong={feedback === 'wrong'}>
      <span>{parts[0]}</span>
      {#if parts.length === 1}<span class="eq">=</span>{/if}
      <span class="ans">
        {#if feedback === 'wrong'}
          <s>{input}</s> <b>{item.task.answer}</b>
        {:else}
          {input || '?'}
        {/if}
      </span>
      {#if parts.length > 1}<span class="eq">{parts[1]}</span>{/if}
    </div>

    <div class="timer"><div style:width="{timeLeft * 100}%" class:slow={timeLeft === 0}></div></div>

    <Keypad onpress={press} />
  </div>
{/if}

<style>
  .train {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 1rem;
    min-height: 100dvh;
    transition: box-shadow 0.3s;
  }
  .fire {
    box-shadow: inset 0 0 40px 10px #ff9f1c, inset 0 0 90px 20px #ff4d6d;
    animation: burn 0.5s infinite alternate;
  }
  .inferno {
    box-shadow: inset 0 0 60px 20px #ffd60a, inset 0 0 140px 40px #ff4d6d, inset 0 0 220px 60px #8338ec;
    animation: burn 0.25s infinite alternate;
  }
  @keyframes burn {
    to {
      filter: saturate(1.4) brightness(1.08);
    }
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    width: min(720px, 100%);
  }
  .x {
    background: rgba(255, 255, 255, 0.12);
    width: 44px;
    height: 44px;
    border-radius: 50%;
    font-size: 1.2rem;
  }
  .progress {
    flex: 1;
    height: 16px;
    background: rgba(0, 0, 0, 0.35);
    border-radius: 99px;
    overflow: hidden;
  }
  .progress div {
    height: 100%;
    background: linear-gradient(90deg, var(--me), var(--good));
    transition: width 0.3s;
  }
  .count {
    font-weight: 800;
    color: var(--muted);
  }
  .meta {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    width: min(720px, 100%);
    font-weight: 800;
    color: var(--muted);
  }
  .meta .goal {
    color: var(--good);
  }
  .combo {
    font-size: 1.4rem;
    font-weight: 900;
    color: var(--gold);
    letter-spacing: 0.1em;
    min-height: 2.2rem;
  }
  .combo b {
    font-size: 2rem;
  }
  .combo.hot {
    animation: wobble 0.4s infinite alternate;
    text-shadow: 0 0 12px #ff4d6d;
  }
  @keyframes wobble {
    to {
      transform: scale(1.12) rotate(-3deg);
    }
  }
  .mult {
    background: var(--bad);
    color: #fff;
    border-radius: 8px;
    padding: 0 0.4rem;
  }
  /* Meldungen haben eine eigene Zeile über der Rechnung und verdecken nie Zahlen. */
  .banner-slot {
    min-height: 3.2rem;
    width: min(720px, 100%);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .banner {
    font-size: clamp(1.3rem, 4.5vw, 2.4rem);
    font-weight: 900;
    color: var(--gold);
    -webkit-text-stroke: 1.5px #000;
    text-shadow: 0 4px 0 #ff4d6d;
    text-align: center;
    white-space: nowrap;
    animation: banner-in 1.8s both;
  }
  @keyframes banner-in {
    0% {
      transform: scale(0.4);
      opacity: 0;
    }
    15% {
      transform: scale(1.08);
      opacity: 1;
    }
    30%,
    75% {
      transform: scale(1);
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  .task {
    font-size: clamp(3rem, 12vw, 6.5rem);
    font-weight: 900;
    display: flex;
    gap: 0.25em;
    align-items: center;
    background: var(--card);
    padding: 0.3em 0.6em;
    border-radius: 32px;
    box-shadow: 0 10px 0 rgba(0, 0, 0, 0.3);
    white-space: nowrap;
  }
  .task.wrong {
    background: var(--bad);
  }
  .eq {
    opacity: 0.6;
  }
  .ans {
    min-width: 1.4em;
    text-align: center;
    color: var(--gold);
  }
  .task.wrong .ans {
    color: #fff;
  }
  .ans s {
    opacity: 0.6;
    font-size: 0.6em;
  }
  .timer {
    width: min(520px, 90%);
    height: 10px;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 99px;
    overflow: hidden;
  }
  .timer div {
    height: 100%;
    background: linear-gradient(90deg, var(--good), var(--gold));
  }
  .timer div.slow {
    background: var(--muted);
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1rem;
    padding: 3rem 1rem;
    text-align: center;
  }
  .big {
    font-size: 6rem;
  }
  .row {
    display: flex;
    gap: 1rem;
  }
</style>
