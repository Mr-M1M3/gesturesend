<script lang="ts">
  import ThumbsDown from "@lucide/svelte/icons/thumbs-down";
  import ThumbsUp from "@lucide/svelte/icons/thumbs-up";
  import { fade } from "svelte/transition";
  import ProgressDisplay from "../shared/ProgressDisplay.svelte";
  import { dur } from "../shared/motion";

  type Props = { event: "select" | "unselect"; fill: number };

  let { event, fill }: Props = $props();
</script>

<div
  aria-live="polite"
  transition:fade={{ duration: dur(200) }}
  class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6 bg-background/80 p-8 backdrop-blur-sm"
>
  <div
    class="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground"
  >
    {#if event === "select"}
      <ThumbsUp class="size-7" />
    {:else}
      <ThumbsDown class="size-7" />
    {/if}
  </div>
  <ProgressDisplay
    class="max-w-xs"
    value={fill}
    reverse={event === "unselect"}
    label={event === "select" ? "Holding to select" : "Holding to unselect"}
  />
  <p class="text-xs text-muted-foreground">Keep holding the gesture to confirm</p>
</div>
