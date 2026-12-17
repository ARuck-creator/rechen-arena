<script lang="ts">
  let { onpress }: { onpress: (k: string) => void } = $props();
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '', '0', 'del'];
</script>

<div class="pad">
  {#each keys as k}
    {#if k === ''}
      <span></span>
    {:else}
      <button
        class:del={k === 'del'}
        onpointerdown={(e) => {
          e.preventDefault();
          onpress(k);
        }}
      >
        {k === 'del' ? '⌫' : k}
      </button>
    {/if}
  {/each}
</div>

<style>
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.7rem;
    width: min(420px, 92vw);
    margin-top: auto;
    margin-bottom: 1rem;
  }
  button {
    font-size: 2.2rem;
    font-weight: 900;
    aspect-ratio: 1.5;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.12);
    box-shadow: 0 6px 0 rgba(0, 0, 0, 0.35);
  }
  button:active {
    transform: translateY(4px);
    box-shadow: 0 2px 0 rgba(0, 0, 0, 0.35);
    background: var(--me);
  }
  .del {
    background: rgba(255, 77, 109, 0.35);
  }
</style>
