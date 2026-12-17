<script lang="ts">
  import { app } from '../lib/store.svelte';
  import { AVATARS, COLORS, levelOf, newProfile } from '../lib/game';
  import { saveProfile } from '../lib/storage';

  let creating = $state(app.profiles.length === 0);
  let name = $state('');
  let avatar = $state(AVATARS[0]);
  let color = $state(COLORS[4]);

  function choose(id: string) {
    app.profile = app.profiles.find((p) => p.id === id) ?? null;
    app.screen = 'home';
  }

  async function create() {
    const n = name.trim();
    if (!n) return;
    const p = newProfile(n.slice(0, 16), avatar, color);
    await saveProfile(p);
    app.profiles.push(p);
    choose(p.id);
  }
</script>

<div class="wrap">
  <h1 class="logo">RECHEN<span>ARENA</span></h1>

  {#if !creating}
    <h2>Wer rechnet?</h2>
    <div class="grid">
      {#each app.profiles as p (p.id)}
        <button class="who" style:--c={p.color} onclick={() => choose(p.id)}>
          <span class="av">{p.avatar}</span>
          <b>{p.name}</b>
          <small>Level {levelOf(p.xp).level}</small>
        </button>
      {/each}
      <button class="who add" onclick={() => (creating = true)}>
        <span class="av">＋</span>
        <b>Neu</b>
      </button>
    </div>
  {:else}
    <div class="panel form">
      <h2>Neuer Spieler</h2>
      <input placeholder="Spitzname" maxlength="16" bind:value={name} />
      <div class="avatars">
        {#each AVATARS as a}
          <button class:sel={a === avatar} onclick={() => (avatar = a)}>{a}</button>
        {/each}
      </div>
      <div class="colors">
        {#each COLORS as c}
          <button class:sel={c === color} style:background={c} aria-label="Farbe" onclick={() => (color = c)}></button>
        {/each}
      </div>
      <div class="row">
        {#if app.profiles.length}
          <button class="btn ghost" onclick={() => (creating = false)}>Zurück</button>
        {/if}
        <button class="btn" style:--me={color} disabled={!name.trim()} onclick={create}>{avatar} Los geht's!</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.5rem;
    padding: 2rem 1rem;
  }
  .logo {
    font-size: clamp(2.6rem, 9vw, 5rem);
    letter-spacing: 0.05em;
    background: linear-gradient(90deg, #ffd60a, #ff4d6d, #8338ec, #3a86ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(0 6px 0 rgba(0, 0, 0, 0.4));
    animation: pulse 2s ease-in-out infinite;
  }
  .logo span {
    margin-left: 0.3em;
  }
  @keyframes pulse {
    50% {
      transform: scale(1.04) rotate(-1deg);
    }
  }
  .grid {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    justify-content: center;
  }
  .who {
    background: var(--c, rgba(255, 255, 255, 0.1));
    width: 150px;
    padding: 1rem;
    border-radius: var(--radius);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.2rem;
    box-shadow: 0 8px 0 rgba(0, 0, 0, 0.35);
  }
  .who:active {
    transform: translateY(4px);
  }
  .who.add {
    background: rgba(255, 255, 255, 0.1);
    border: 3px dashed rgba(255, 255, 255, 0.35);
  }
  .av {
    font-size: 3.4rem;
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    width: min(520px, 100%);
  }
  input {
    font: inherit;
    font-size: 1.4rem;
    padding: 0.7rem 1rem;
    border-radius: 14px;
    border: none;
    user-select: text;
    -webkit-user-select: text;
  }
  .avatars {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    gap: 0.4rem;
  }
  .avatars button {
    font-size: 2rem;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 14px;
    padding: 0.3rem 0;
  }
  .avatars .sel {
    background: rgba(255, 255, 255, 0.35);
    outline: 3px solid #fff;
  }
  .colors {
    display: flex;
    gap: 0.6rem;
    justify-content: center;
  }
  .colors button {
    width: 40px;
    height: 40px;
    border-radius: 50%;
  }
  .colors .sel {
    outline: 4px solid #fff;
    outline-offset: 2px;
  }
  .row {
    display: flex;
    gap: 0.8rem;
    justify-content: flex-end;
  }
  .btn:disabled {
    opacity: 0.4;
  }
</style>
