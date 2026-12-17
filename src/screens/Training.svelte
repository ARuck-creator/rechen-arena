<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { app, persist } from '../lib/store.svelte';
  import { CARD_BY_ID, cardsOf, moduleInfo, type Task } from '../lib/cards';
  import { answer, pickSession, shuffle, today } from '../lib/leitner';
  import { awardBadges, comboMultiplier, levelOf, updateStreak, xpFor, type SessionStats } from '../lib/game';
  import { say, sfxBoom, sfxCorrect, sfxFanfare, sfxLevelUp, sfxWrong } from '../lib/audio';
  import { confetti, emojiBurst, rain, shake } from '../lib/fx';
  import Keypad from '../components/Keypad.svelte';

  interface Item {
    cardId: string;
    task: Task;
    repeat: boolean;
  }

  const p = app.profile!;
  const mod = moduleInfo(app.module);
  const day = today();
  const targetMs = p.settings.targetSec * mod.timeFactor * 1000;

  const ordered = cardsOf(app.module).map((c) => c.id);
  const ids = app.bonus
    ? shuffle(ordered.filter((id) => p.cards[id])).slice(0, 15)
    : shuffle(pickSession(ordered, p.cards, day));

  let queue = $state<Item[]>(ids.map((id) => ({ cardId: id, task: CARD_BY_ID.get(id)!.make(), repeat: false })));
  let idx = $state(0);
  let input = $state('');
  let combo = $state(0);
  let feedback = $state<null | 'right' | 'wrong'>(null);
  let shout = $state<{ text: string; key: number } | null>(null);
  let elapsed = $state(0);
  let shownAt = performance.now();
  let raf = 0;
  let locked = false;
  const levelBefore = levelOf(p.xp).level;
  const stats: SessionStats = { module: app.bonus ? 'bonus' : app.module, answered: 0, correct: 0, maxCombo: 0, xp: 0 };
  let taskEl: HTMLDivElement | undefined = $state();

  const item = $derived(queue[idx]);
  const parts = $derived(item ? item.task.text.split('?') : []);
  const firstCount = ids.length;
  const done = $derived(queue.slice(0, idx).filter((q) => !q.repeat).length);
  const timeLeft = $derived(Math.max(0, 1 - elapsed / targetMs));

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
    elapsed = performance.now() - shownAt;
    raf = requestAnimationFrame(tick);
  }
  onMount(() => {
    shownAt = performance.now();
    raf = requestAnimationFrame(tick);
  });
  onDestroy(() => cancelAnimationFrame(raf));

  function showShout(text: string) {
    shout = { text, key: Math.random() };
  }

  function origin() {
    const r = taskEl?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 3];
  }

  function press(k: string) {
    if (locked || !item) return;
    if (k === 'del') {
      input = input.slice(0, -1);
      return;
    }
    if (input.length >= 3) return;
    input += k;
    if (input.length >= String(item.task.answer).length) check();
  }

  function check() {
    locked = true;
    const ms = performance.now() - shownAt;
    const correct = Number(input) === item.task.answer;
    const fast = ms <= targetMs;
    const lvlBefore = levelOf(p.xp).level;

    if (!item.repeat) {
      stats.answered++;
      p.stats.answered++;
      if (!app.bonus) p.cards[item.cardId] = answer(p.cards[item.cardId], correct, fast, day);
    }

    if (correct) {
      combo++;
      const gain = xpFor(true, fast, combo);
      p.xp += gain;
      stats.xp += gain;
      if (!item.repeat) {
        stats.correct++;
        p.stats.correct++;
      }
      stats.maxCombo = Math.max(stats.maxCombo, combo);
      p.stats.bestCombo = Math.max(p.stats.bestCombo, combo);
      feedback = 'right';
      sfxCorrect(combo);
      const [x, y] = origin();
      confetti(x, y, 25 + combo * 3, 8 + Math.min(combo, 20) / 2);
      if (fast) emojiBurst(['⚡'], x, y, 3, 8);

      if (PHRASES[combo] || (combo > 50 && combo % 10 === 0)) {
        const text = PHRASES[combo] ?? 'Wahnsinn!';
        showShout(`${combo}er-COMBO! ${text}`);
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
      // Falsche Aufgabe kommt nach drei anderen noch einmal.
      const again: Item = { cardId: item.cardId, task: item.task, repeat: true };
      queue.splice(Math.min(idx + 4, queue.length), 0, again);
    }

    const lvlAfter = levelOf(p.xp).level;
    if (lvlAfter > lvlBefore) {
      setTimeout(() => {
        sfxLevelUp();
        showShout(`LEVEL ${lvlAfter}! ${levelOf(p.xp).title}`);
        say(`Level ${lvlAfter}!`);
        rain(['⬆️', '🌟', '🏆']);
      }, 300);
    }

    void persist();
    setTimeout(next, correct ? 350 : 1600);
  }

  function next() {
    feedback = null;
    input = '';
    idx++;
    locked = false;
    shownAt = performance.now();
    if (idx >= queue.length) finish();
  }

  async function finish() {
    let usedJoker = false;
    if (stats.answered > 0) {
      p.stats.sessions++;
      usedJoker = updateStreak(p, day);
    }
    const badges = awardBadges(p, day, stats);
    await persist();
    app.lastResult = { stats, badges, levelBefore, levelAfter: levelOf(p.xp).level, usedJoker };
    app.screen = 'result';
  }

  function quit() {
    if (stats.answered > 0) void finish();
    else app.screen = 'home';
  }

  function onKey(e: KeyboardEvent) {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  }

  function startBonus() {
    app.bonus = true;
    app.screen = 'home';
    setTimeout(() => (app.screen = 'train'));
  }
</script>

<svelte:window onkeydown={onKey} />

{#if queue.length === 0}
  <div class="empty">
    <div class="big">🏖️</div>
    <h2>Für heute alles geschafft!</h2>
    <p>Im Modul „{mod.name}“ ist gerade keine Karte fällig. Morgen geht's weiter.</p>
    <div class="row">
      <button class="btn ghost" onclick={() => (app.screen = 'home')}>Zurück</button>
      {#if ordered.some((id) => p.cards[id])}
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

    <div class="combo" class:hot={combo >= 5}>
      {#if combo > 1}
        <b>{combo}</b> COMBO <span class="mult">×{comboMultiplier(combo)}</span>
      {:else}
        &nbsp;
      {/if}
    </div>

    <div class="task" bind:this={taskEl} class:right={feedback === 'right'} class:wrong={feedback === 'wrong'}>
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

  {#if shout}
    {#key shout.key}
      <div class="shout">{shout.text}</div>
    {/key}
  {/if}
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
    transition: transform 0.1s;
    white-space: nowrap;
  }
  .task.right {
    background: var(--good);
    transform: scale(1.08);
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
  .task.right .ans,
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
  .shout {
    position: fixed;
    top: 30%;
    left: 50%;
    z-index: 90;
    pointer-events: none;
    font-size: clamp(2rem, 7vw, 4.5rem);
    font-weight: 900;
    text-align: center;
    color: var(--gold);
    -webkit-text-stroke: 3px #000;
    text-shadow: 0 8px 0 #ff4d6d;
    animation: shout 1.6s forwards;
    white-space: nowrap;
  }
  @keyframes shout {
    0% {
      transform: translate(-50%, -50%) scale(0.2) rotate(-20deg);
      opacity: 0;
    }
    15% {
      transform: translate(-50%, -50%) scale(1.3) rotate(5deg);
      opacity: 1;
    }
    30% {
      transform: translate(-50%, -50%) scale(1) rotate(-3deg);
    }
    80% {
      opacity: 1;
    }
    100% {
      transform: translate(-50%, -120%) scale(1.1);
      opacity: 0;
    }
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
