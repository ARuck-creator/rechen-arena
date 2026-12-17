<script lang="ts">
  import { app } from '../lib/store.svelte';
  import { BADGES } from '../lib/game';

  const p = app.profile!;
</script>

<div class="wrap">
  <div class="head">
    <button class="btn ghost" onclick={() => (app.screen = 'home')}>← Zurück</button>
    <h1>🏅 Abzeichen</h1>
    <span>{Object.keys(p.badges).length}/{BADGES.length}</span>
  </div>
  <div class="grid">
    {#each BADGES as b (b.id)}
      <div class="panel badge" class:got={p.badges[b.id]}>
        <span>{p.badges[b.id] ? b.emoji : '🔒'}</span>
        <b>{b.name}</b>
        <small>{b.desc}</small>
      </div>
    {/each}
  </div>
</div>

<style>
  .wrap {
    padding: 1rem;
    max-width: 1000px;
    margin: 0 auto;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  .head h1 {
    flex: 1;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 0.8rem;
  }
  .badge {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.2rem;
    opacity: 0.45;
  }
  .badge.got {
    opacity: 1;
    border: 3px solid var(--gold);
  }
  .badge span {
    font-size: 3rem;
  }
  small {
    color: var(--muted);
  }
</style>
