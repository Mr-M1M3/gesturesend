<script lang="ts">
  import type { Snippet } from "svelte";
  import Check from "@lucide/svelte/icons/check";
  import { scale } from "svelte/transition";
  import { cn } from "$lib/utils";
  import MediaThumb from "./MediaThumb.svelte";
  import { dur, ease } from "./motion";

  type Props = {
    system_path: string;
    name: string;
    kind?: string | null;
    label?: string | null;
    selected?: boolean;
    current?: boolean;
    /** Rendered on top of the thumbnail (e.g. a hold progress bar). */
    overlay?: Snippet;
    /** Metadata lines under the file name. */
    children?: Snippet;
    class?: string;
  };

  let {
    system_path,
    name,
    kind,
    label,
    selected = false,
    current = false,
    overlay,
    children,
    class: className,
  }: Props = $props();
</script>

<div
  class={cn(
    "flex h-full flex-col overflow-hidden rounded-xl border bg-card transition-[border-color,box-shadow] duration-300 motion-reduce:transition-none",
    selected && "border-primary ring-2 ring-primary/30",
    current && !selected && "ring-2 ring-ring ring-offset-2 ring-offset-background",
    className,
  )}
>
  <div class="relative aspect-square w-full">
    <MediaThumb {system_path} {name} {kind} {label} fit="cover" />
    {#if selected}
      <span
        in:scale={{ start: 0.6, duration: dur(200), easing: ease }}
        class="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
      >
        <Check class="size-3.5" />
      </span>
    {/if}
    {@render overlay?.()}
  </div>
  <div class="flex min-w-0 flex-col gap-1 p-3">
    <p class="truncate text-sm font-medium text-foreground" title={name}>
      {name}
    </p>
    {@render children?.()}
  </div>
</div>
