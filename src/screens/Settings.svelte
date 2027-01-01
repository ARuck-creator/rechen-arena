<script lang="ts">
  import { app, persist } from '../lib/store.svelte';
  import { deleteProfile, exportBackup, importBackup } from '../lib/storage';

  const p = app.profile!;
  let msg = $state('');
  let confirmDelete = $state(false);

  async function save() {
    await persist();
  }

  async function onImport(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const imported = await importBackup(file);
      for (const ip of imported) {
        const i = app.profiles.findIndex((x) => x.id === ip.id);
        if (i >= 0) app.profiles[i] = ip;
        else app.profiles.push(ip);
      }
      app.profile = null;
      app.screen = 'profiles';
    } catch (err) {
      msg = `Das hat nicht geklappt: ${(err as Error).message}`;
    }
  }

  async function remove() {
    await deleteProfile(p.id);
    app.profiles = app.profiles.filter((x) => x.id !== p.id);
    app.profile = null;
    app.screen = 'profiles';
  }
</script>

<div class="wrap">
  <div class="head">
    <button class="btn ghost" onclick={() => (app.screen = 'home')}>← Zurück</button>
    <h1>⚙️ Einstellungen</h1>
  </div>

  <div class="panel">
    <h3>Zielzeit für „schnell“: {p.settings.targetSec.toLocaleString('de-DE', { minimumFractionDigits: 1 })} Sekunden</h3>
    <p>
      Nur schnelle richtige Antworten bringen eine Karte ins nächste Fach. Schwerere Module bekommen automatisch mehr Zeit.
      Bei jedem Level-Up passt die App die Zeit an deine gemessene Durchschnittszeit plus 10 % an.
    </p>
    <input type="range" min="1" max="15" step="0.5" bind:value={p.settings.targetSec} onchange={save} />
  </div>

  <div class="panel toggles">
    <label><input type="checkbox" bind:checked={p.settings.sound} onchange={save} /> 🔊 Sounds</label>
    <label><input type="checkbox" bind:checked={p.settings.voice} onchange={save} /> 🗣️ Ansager-Stimme</label>
  </div>

  <div class="panel">
    <h3>Sicherung</h3>
    <p>Alle Spieler als Datei speichern oder auf einem anderen Gerät wieder einlesen.</p>
    <div class="row">
      <button class="btn ghost" onclick={() => exportBackup($state.snapshot(app.profiles))}>💾 Sicherung speichern</button>
      <label class="btn ghost">📂 Sicherung laden<input type="file" accept="application/json,.json" hidden onchange={onImport} /></label>
    </div>
    {#if msg}<p class="err">{msg}</p>{/if}
  </div>

  <div class="panel">
    <h3>Spieler löschen</h3>
    {#if !confirmDelete}
      <button class="btn ghost" onclick={() => (confirmDelete = true)}>🗑️ {p.name} löschen</button>
    {:else}
      <p>Wirklich? Alle Fortschritte von {p.name} gehen verloren.</p>
      <div class="row">
        <button class="btn ghost" onclick={() => (confirmDelete = false)}>Nein</button>
        <button class="btn danger" onclick={remove}>Ja, löschen</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .wrap {
    padding: 1rem;
    max-width: 720px;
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
  p {
    color: var(--muted);
  }
  input[type='range'] {
    width: 100%;
    accent-color: var(--me);
  }
  .toggles {
    display: flex;
    gap: 2rem;
    font-size: 1.2rem;
    font-weight: 700;
  }
  .toggles input {
    width: 1.4rem;
    height: 1.4rem;
    accent-color: var(--me);
  }
  .row {
    display: flex;
    gap: 0.8rem;
    flex-wrap: wrap;
  }
  .row .btn {
    font-size: 1rem;
  }
  .danger {
    background: var(--bad);
  }
  .err {
    color: var(--bad);
  }
</style>
