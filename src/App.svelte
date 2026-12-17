<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/store.svelte';
  import { loadProfiles, requestPersistence } from './lib/storage';
  import { attachFx } from './lib/fx';
  import { configureAudio, unlockAudio } from './lib/audio';
  import ProfileSelect from './screens/ProfileSelect.svelte';
  import Home from './screens/Home.svelte';
  import Training from './screens/Training.svelte';
  import Result from './screens/Result.svelte';
  import Badges from './screens/Badges.svelte';
  import Settings from './screens/Settings.svelte';

  let canvas: HTMLCanvasElement;
  let ready = $state(false);

  onMount(async () => {
    attachFx(canvas);
    app.profiles = (await loadProfiles()).sort((a, b) => a.createdAt - b.createdAt);
    void requestPersistence();
    ready = true;
  });

  $effect(() => {
    const s = app.profile?.settings;
    if (s) configureAudio(s.sound, s.voice);
  });
</script>

<svelte:window onpointerdown={unlockAudio} onkeydown={unlockAudio} />

<main style:--me={app.profile?.color ?? '#8338ec'}>
  {#if ready}
    {#if app.screen === 'profiles' || !app.profile}
      <ProfileSelect />
    {:else if app.screen === 'home'}
      <Home />
    {:else if app.screen === 'train'}
      <Training />
    {:else if app.screen === 'result'}
      <Result />
    {:else if app.screen === 'badges'}
      <Badges />
    {:else if app.screen === 'settings'}
      <Settings />
    {/if}
  {/if}
</main>
<canvas class="fx" bind:this={canvas}></canvas>

<style>
  main {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }
  .fx {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    pointer-events: none;
    z-index: 100;
  }
</style>
