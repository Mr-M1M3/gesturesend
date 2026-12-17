<script lang="ts">
  import FileIcon from "@lucide/svelte/icons/file";
  import Music from "@lucide/svelte/icons/music";
  import { cn } from "$lib/utils";
  import Thumbnail from "@/components/Thumbnail.svelte";
  import { convertFileSrc } from "@tauri-apps/api/core";

  type Props = {
    system_path: string;
    name: string;
    kind?: string | null;
    /** Text shown on the icon card for non-visual files. */
    label?: string | null;
    fit?: "contain" | "cover";
    class?: string;
  };

  let {
    system_path,
    name,
    kind,
    label,
    fit = "contain",
    class: className,
  }: Props = $props();

  const fitClass = $derived(
    fit === "cover" ? "object-cover" : "object-contain",
  );
</script>

<div
  class={cn(
    "relative flex size-full items-center justify-center overflow-hidden bg-muted",
    className,
  )}
>
  {#if kind === "image"}
    <img
      src={convertFileSrc(system_path)}
      alt={name}
      loading="lazy"
      decoding="async"
      class={cn("size-full", fitClass)}
    />
  {:else if kind === "video" || kind === "audio"}
    <Thumbnail {name} {system_path} />
  {:else}
    <div class="flex flex-col items-center gap-3 text-muted-foreground">
      <FileIcon class="size-8" />
      <span
        class="rounded-md border bg-background px-2.5 py-1 text-xs font-semibold tracking-wide text-foreground"
      >
        {label ?? kind ?? "File"}
      </span>
    </div>
  {/if}
</div>
