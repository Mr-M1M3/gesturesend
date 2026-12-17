<script lang="ts">
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import MonitorSmartphone from "@lucide/svelte/icons/monitor-smartphone";

  type Props = { alias: string; detail?: string; onclick?: () => void };

  let { alias, detail, onclick }: Props = $props();
</script>

{#snippet body()}
  <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
    <MonitorSmartphone class="size-4" />
  </span>
  <span class="flex min-w-0 flex-1 flex-col">
    <span class="truncate text-sm font-medium text-foreground">{alias}</span>
    {#if detail}
      <span class="truncate text-xs text-muted-foreground">{detail}</span>
    {/if}
  </span>
{/snippet}

{#if onclick}
  <button
    type="button"
    {onclick}
    class="flex w-full items-center gap-4 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
  >
    {@render body()}
    <ChevronRight class="size-4 shrink-0 text-muted-foreground" />
  </button>
{:else}
  <div class="flex w-full items-center gap-4 rounded-xl border bg-card p-3">
    {@render body()}
  </div>
{/if}