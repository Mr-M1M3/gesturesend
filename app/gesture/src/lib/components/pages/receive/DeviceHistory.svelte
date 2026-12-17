<script lang="ts">
  import History from "@lucide/svelte/icons/history";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { Button } from "$lib/components/ui/button";
  import DeviceHistoryDialog from "./DeviceHistoryDialog.svelte";
  import type { DeviceSummary } from "./received";
  import { dur } from "../shared/motion";

  const INLINE = 3;

  type Props = {
    summaries: DeviceSummary[];
    formatTime: (ts: number) => string;
    onSelect: (key: string) => void;
  };

  let { summaries, formatTime, onSelect }: Props = $props();
  let allOpen = $state(false);
</script>

{#if summaries.length > 0}
  <div transition:fade={{ duration: dur(200) }} class="flex shrink-0 items-center gap-4 overflow-hidden">
    <p class="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
      <History class="size-4" />
      <span class="hidden sm:inline">Received from</span>
      {summaries.length} {summaries.length === 1 ? "device" : "devices"}
    </p>
    <ul class="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
      {#each summaries.slice(0, INLINE) as s (s.key)}
        <li animate:flip={{ duration: dur(300) }} class="min-w-0">
          <Button variant="secondary" size="sm" class="max-w-40 rounded-full" onclick={() => onSelect(s.key)}>
            <span class="truncate">{s.device.alias}</span>
          </Button>
        </li>
      {/each}
    </ul>
    {#if summaries.length > INLINE}
      <Button variant="ghost" size="sm" class="shrink-0" onclick={() => (allOpen = true)}>View all</Button>
    {/if}
  </div>
{/if}

<DeviceHistoryDialog
  bind:open={allOpen}
  {summaries}
  {formatTime}
  onSelect={(key) => {
    allOpen = false;
    onSelect(key);
  }}
/>