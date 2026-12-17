<script lang="ts">
  import type { Snippet } from "svelte";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Play from "@lucide/svelte/icons/play";
  import Square from "@lucide/svelte/icons/square";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "$lib/components/ui/button";
  import { Kbd } from "$lib/components/ui/kbd";
  import { fade, scale } from "svelte/transition";
  import { dur, ease } from "../shared/motion";

  type Props = {
    hasMedia: boolean;
    isIdle: boolean;
    armHint: string | null;
    canOpenFolder: boolean;
    canClear: boolean;
    canStart: boolean;
    canStop: boolean;
    onOpenFolder: () => void;
    onClear: () => void;
    onStart: () => void;
    onStop: () => void;
    /** Secondary dialog triggers rendered in the tool row. */
    tools?: Snippet;
  };

  let p: Props = $props();

  // Exactly one primary action per state.
  const primary = $derived(!p.isIdle ? "stop" : p.hasMedia ? "start" : "open");
</script>

<div class="flex shrink-0 items-center justify-between gap-6">
  <div class="flex items-center gap-1">
    <Button variant="ghost" size="icon" onclick={p.onOpenFolder} disabled={!p.canOpenFolder} aria-label="Open folder" title="Open folder (Ctrl+O)" aria-keyshortcuts="Control+O Meta+O">
      <FolderOpen />
    </Button>
    {@render p.tools?.()}
    <Button variant="ghost" size="icon" onclick={p.onClear} disabled={!p.canClear} aria-label="Clear selection" title="Clear selection (Esc)" aria-keyshortcuts="Escape">
      <X />
    </Button>
  </div>

  <div class="flex min-w-0 items-center gap-4">
    {#if p.armHint}
      <p transition:fade={{ duration: dur(200) }} class="hidden truncate text-sm text-muted-foreground md:block">
        {p.armHint}
      </p>
    {/if}
    <div class="grid">
      {#key primary}
        <div class="col-start-1 row-start-1" in:scale={{ start: 0.94, duration: dur(250), easing: ease }}>
          {#if primary === "stop"}
            <Button variant="destructive" size="lg" class="rounded-full" onclick={p.onStop} disabled={!p.canStop} aria-keyshortcuts="Control+Enter Meta+Enter">
              <Square data-icon="inline-start" />
              Stop sharing
              <Kbd class="hidden sm:inline-flex">Ctrl+Enter</Kbd>
            </Button>
          {:else if primary === "start"}
            <Button size="lg" class="rounded-full" onclick={p.onStart} disabled={!p.canStart} aria-keyshortcuts="Control+Enter Meta+Enter">
              <Play data-icon="inline-start" />
              Start sharing
              <Kbd class="hidden sm:inline-flex">Ctrl+Enter</Kbd>
            </Button>
          {:else}
            <Button size="lg" class="rounded-full" onclick={p.onOpenFolder} disabled={!p.canOpenFolder} aria-keyshortcuts="Control+O Meta+O">
              <FolderOpen data-icon="inline-start" />
              Open folder
              <Kbd class="hidden sm:inline-flex">Ctrl+O</Kbd>
            </Button>
          {/if}
        </div>
      {/key}
    </div>
  </div>
</div>
