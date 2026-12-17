<!-- src/lib/components/transfer/shared/GestureSpinner.svelte -->
<script lang="ts">
  import { fade } from "svelte/transition";
  import { cn } from "$lib/utils";
  import { dur } from "./motion";

  type Props = { gesture?: string; class?: string };

  let { gesture, class: className }: Props = $props();
</script>

<span
  role="status"
  aria-live="polite"
  transition:fade={{ duration: dur(200) }}
  class={cn(
    "inline-flex items-center gap-2 text-xs text-muted-foreground",
    className,
  )}
>
  <span
    aria-hidden="true"
    class="size-3.5 rounded-full border-2 border-primary/25 border-t-primary animate-spin motion-reduce:animate-pulse"
  ></span>
  <span class={gesture ? "" : "sr-only"}>
    {gesture ?? "Processing gesture"}
  </span>
</span>
