<script lang="ts">
  import { app } from '../lib/store.svelte';
  import { MODULES, cardsOf, type ModuleId } from '../lib/cards';
  import { boxCounts, dueCount, pickSession, today } from '../lib/leitner';
  import { currentStreak, levelOf } from '../lib/game';
  import { CHALLENGE_MINUTES, CHALLENGE_ORDER } from '../lib/session';

  const p = $derived(app.profile!);
  const lvl = $derived(levelOf(p.xp));
  const day = today();
  const streak = $derived(currentStreak(p, day));

  const info = $derived(
    MODULES.map((m) => {
      const ids = cardsOf(m.id).map((c) => c.id);
      return { ...m, total: ids.length, counts: boxCounts(ids, p.cards), due: dueCount(ids, p.cards, day) };
    }),
  );

  // Tages-Challenge: wie viele Aufgaben heute insgesamt anstehen.
  const challengeTasks = $derived(
    CHALLENGE_ORDER.reduce((n, m) => n + pickSession(cardsOf(m).map((c) => c.id), p.cards, day).length, 0),
  );
  const challengeDone = $derived(p.challengeDay === day);

  function start(id: ModuleId) {
    app.module = id;
    app.bonus = false;
    app.challenge = false;
    app.screen = 'train';
  }

  function startChallenge() {
    app.bonus = false;
    app.challenge = true;
    app.screen = 'train';
  }
</script>

<div class="wrap">
  <header class="panel">
    <span class="av">{p.avatar}</span>
    <div class="me">
      <h2>{p.name}</h2>
      <div class="title">Level {lvl.level} · {lvl.title}</div>
      <div class="xpbar"><div style:width="{lvl.progress * 100}%"></div></div>
      <small>{p.xp} XP · noch {lvl.toNext} bis Level {lvl.level + 1}</small>
    </div>
    <div class="streak" class:off={streak === 0}>
      <span>🔥</span>
      <b>{streak}</b>
      <small>{streak === 1 ? 'Tag' : 'Tage'}</small>
    </div>
  </header>

  <section class="challenge panel" class:done={challengeDone}>
    <div class="ch-text">
      <h2>🏁 Tages-Challenge</h2>
      <small>
        {#if challengeDone}
          Heute geschafft ✓ · weiterüben ist trotzdem möglich
        {:else}
          Ca. {CHALLENGE_MINUTES} Minuten, Aufgabe für Aufgabe, immer ein bisschen schwerer
        {/if}
      </small>
    </div>
    <button class="btn" onclick={startChallenge} disabled={challengeTasks === 0}>
      {challengeTasks === 0 ? 'Heute alles geschafft' : `Start · ${challengeTasks} Aufgaben`}
    </button>
  </section>

  <h3 class="heading">Alle Spielvarianten</h3>
  <div class="modules">
    {#each info as m (m.id)}
      <button class="mod panel" onclick={() => start(m.id)}>
        <div class="top">
          <span class="emo">{m.emoji}</span>
          <div>
            <h3>{m.name}</h3>
            <small>{m.short}</small>
          </div>
          {#if m.due > 0}<span class="due">{m.due} fällig</span>{/if}
        </div>
        <div class="boxes" title="Leitner-Fächer">
          {#each [1, 2, 3, 4, 5] as b}
            <div class="box b{b}">
              <div class="fill" style:height="{(m.counts[b] / Math.max(1, ...m.counts.slice(1))) * 100}%"></div>
              <span>{m.counts[b]}</span>
            </div>
          {/each}
          <div class="box new"><span>{m.counts[0]}</span><small>neu</small></div>
        </div>
      </button>
    {/each}
  </div>

  <nav>
    <button class="btn ghost" onclick={() => (app.screen = 'badges')}>🏅 Abzeichen ({Object.keys(p.badges).length})</button>
    <button class="btn ghost" onclick={() => (app.screen = 'settings')}>⚙️ Einstellungen</button>
    <button class="btn ghost" onclick={() => (app.screen = 'profiles')}>👥 Spieler wechseln</button>
  </nav>
</div>

<style>
  .wrap {
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    max-width: 1000px;
    margin: 0 auto;
    width: 100%;
  }
  header {
    display: flex;
    align-items: center;
    gap: 1rem;
    border: 4px solid var(--me);
  }
  .av {
    font-size: 4rem;
  }
  .me {
    flex: 1;
  }
  .title {
    color: var(--gold);
    font-weight: 800;
  }
  .xpbar {
    height: 14px;
    background: rgba(0, 0, 0, 0.35);
    border-radius: 99px;
    overflow: hidden;
    margin: 0.3rem 0;
  }
  .xpbar div {
    height: 100%;
    background: linear-gradient(90deg, var(--me), var(--gold));
    border-radius: 99px;
  }
  small {
    color: var(--muted);
  }
  .streak {
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 1.6rem;
    line-height: 1;
  }
  .streak span {
    font-size: 2.6rem;
    animation: flicker 0.8s infinite alternate;
  }
  .streak.off span {
    filter: grayscale(1);
    animation: none;
  }
  @keyframes flicker {
    to {
      transform: scale(1.12) rotate(4deg);
    }
  }
  .modules {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 1rem;
  }
  .mod {
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }
  .mod:active {
    transform: translateY(4px);
  }
  .top {
    display: flex;
    gap: 0.7rem;
    align-items: center;
  }
  .top > div {
    flex: 1;
  }
  .emo {
    font-size: 2.4rem;
  }
  .due {
    background: var(--bad);
    padding: 0.2rem 0.6rem;
    border-radius: 99px;
    font-weight: 800;
    font-size: 0.85rem;
  }
  .boxes {
    display: flex;
    gap: 0.35rem;
    height: 56px;
  }
  .box {
    flex: 1;
    position: relative;
    background: rgba(0, 0, 0, 0.3);
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-weight: 800;
  }
  .box span,
  .box small {
    position: relative;
    font-size: 0.8rem;
  }
  .fill {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
  }
  .b1 .fill { background: #ff4d6d; }
  .b2 .fill { background: #ff9f1c; }
  .b3 .fill { background: #ffd60a; }
  .b4 .fill { background: #2ec4b6; }
  .b5 .fill { background: #06d6a0; }
  .box.new {
    background: transparent;
    border: 2px dashed rgba(255, 255, 255, 0.25);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem;
    justify-content: center;
  }
  nav .btn {
    font-size: 1rem;
  }
  .challenge {
    display: flex;
    align-items: center;
    gap: 1rem;
    border: 4px solid var(--gold);
    flex-wrap: wrap;
  }
  .challenge.done {
    border-color: var(--good);
  }
  .ch-text {
    flex: 1;
    min-width: 200px;
  }
  .challenge h2 {
    margin: 0;
  }
  .heading {
    margin: 0.5rem 0 -0.4rem;
    color: var(--muted);
  }
  .btn:disabled {
    opacity: 0.5;
  }
</style>
