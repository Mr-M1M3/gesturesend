<script lang="ts">
  import Inbox from "@lucide/svelte/icons/inbox";
  import Radio from "@lucide/svelte/icons/radio";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import { fade, fly } from "svelte/transition";
  import { Button } from "$lib/components/ui/button";
  import ProgressDisplay from "../shared/ProgressDisplay.svelte";
  import { dur, ease } from "../shared/motion";

  type Props = {
    mode: "idle" | "receiving" | "failed";
    progress: number;
    savedCount: number;
    onShowFiles: () => void;
    onShowErrors: () => void;
  };

  let { mode, progress, savedCount, onShowFiles, onShowErrors }: Props = $props();
</script>

<div class="grid min-h-0 flex-1 place-items-center overflow-hidden rounded-2xl border bg-card">
  {#key mode}
    <div
      class="col-start-1 row-start-1 flex w-full max-w-md flex-col items-center gap-8 p-8 text-center"
      in:fly={{ y: 16, duration: dur(350), easing: ease }}
      out:fade={{ duration: dur(200) }}
    >
      {#if mode === "receiving"}
        <div class="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Inbox class="size-7" />
        </div>
        <ProgressDisplay value={progress} label="Transfer progress" />
        <Button size="lg" class="rounded-full" onclick={onShowFiles}>View incoming files</Button>
      {:else if mode === "failed"}
        <div class="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <TriangleAlert class="size-7" />
        </div>
        <p class="text-sm text-muted-foreground">Check what went wrong, then ask the sender to share again.</p>
        <Button size="lg" variant="destructive" class="rounded-full" onclick={onShowErrors}>View details</Button>
      {:else}
        <div class="relative flex size-20 items-center justify-center">
          <span class="absolute inset-0 rounded-full bg-primary/15 motion-safe:animate-ping"></span>
          <span class="relative flex size-20 items-center justify-center rounded-full border bg-background text-primary">
            <Radio class="size-8" />
          </span>
        </div>
        <p class="text-sm text-muted-foreground">
          Incoming files open automatically. Keep your hand visible in the camera to use gestures.
        </p>
        {#if savedCount > 0}
          <Button size="lg" class="rounded-full" onclick={onShowFiles}>
            Received files ({savedCount})
          </Button>
        {/if}
      {/if}
    </div>
  {/key}
</div>
