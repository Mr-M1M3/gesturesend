<script lang="ts">
  import LayoutGrid from "@lucide/svelte/icons/layout-grid";
  import { flip } from "svelte/animate";
  import { scale } from "svelte/transition";
  import { ext_to_media_kind } from "@/media-kind";
  import type { SharedMedia } from "@/states/share.svelte";
  import * as Dialog from "$lib/components/ui/dialog";
  import { Button } from "$lib/components/ui/button";
  import { Progress } from "$lib/components/ui/progress";
  import { cn } from "$lib/utils";
  import FileCard from "../shared/FileCard.svelte";
  import { dur, ease, stagger } from "../shared/motion";

  type Change = { path: string; type: "added" | "removed"; seq: number } | null;
  type Props = {
    media: SharedMedia[];
    selected: Set<string>;
    focused: number;
    busy: boolean;
    hold: { event: "select" | "unselect" } | null;
    holdFill: number;
    recentChange: Change;
    animSelect: string;
    animUnselect: string;
    tileRefs: Array<HTMLButtonElement | null>;
    onTileClick: (index: number) => void;
  };

  let p: Props = $props();
  let open = $state(false);
</script>

<Button variant="ghost" size="icon" onclick={() => (open = true)} disabled={p.media.length === 0} aria-label="Browse all files" title="Browse all files">
  <LayoutGrid />
</Button>

<Dialog.Root bind:open>
  <Dialog.Content class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-4xl motion-reduce:animate-none">
    <Dialog.Header>
      <Dialog.Title>All files</Dialog.Title>
      <Dialog.Description>
        {p.media.length} files, {p.selected.size} selected. Tap a file to select or unselect it.
      </Dialog.Description>
    </Dialog.Header>
    <div role="listbox" aria-label="Media files" aria-disabled={p.busy} class="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-2">
      <div class="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
        {#each p.media as item, i (item.system_path)}
          {@const isSelected = p.selected.has(item.system_path)}
          {@const isCurrent = i === p.focused}
          {@const change = p.recentChange?.path === item.system_path ? p.recentChange : null}
          <button
            bind:this={p.tileRefs[i]}
            type="button"
            role="option"
            aria-selected={isSelected}
            aria-current={isCurrent ? "true" : undefined}
            disabled={p.busy}
            onclick={() => p.onTileClick(i)}
            animate:flip={{ duration: dur(300) }}
            in:scale|global={{ start: 0.92, duration: dur(300), delay: stagger(i), easing: ease }}
            class={cn(
              "rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
              change?.type === "added" && p.animSelect,
              change?.type === "removed" && p.animUnselect,
            )}
          >
            <FileCard system_path={item.system_path} name={item.name} kind={item.kind} label={ext_to_media_kind(item.name)} selected={isSelected} current={isCurrent}>
              {#snippet overlay()}
                {#if isCurrent && p.hold}
                  <div class="absolute inset-x-0 bottom-0 bg-background/80 p-2">
                    <Progress value={p.holdFill} class={cn("h-1.5", p.hold.event === "unselect" && "rotate-180")} />
                  </div>
                {/if}
              {/snippet}
              {#if isSelected}
                <p class="text-xs font-medium text-primary">Selected</p>
              {/if}
            </FileCard>
          </button>
        {/each}
      </div>
    </div>
  </Dialog.Content>
</Dialog.Root>
