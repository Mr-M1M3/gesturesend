<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { Button } from "$lib/components/ui/button";
  import { cn } from "$lib/utils";

  type Props = {
    name: string | null;
    position: string;
    selected: boolean;
    canNavigate: boolean;
    canToggle: boolean;
    /** Fades out (layout kept stable) while a session card is shown. */
    muted?: boolean;
    onPrevious: () => void;
    onNext: () => void;
    onToggle: () => void;
  };

  let { name, position, selected, canNavigate, canToggle, muted = false, onPrevious, onNext, onToggle }: Props =
    $props();
</script>

<div
  inert={muted}
  class={cn(
    "flex shrink-0 items-center justify-center gap-4 transition-opacity duration-300 motion-reduce:transition-none",
    muted && "opacity-0",
  )}
>
  <Button variant="outline" size="icon" class="rounded-full" onclick={onPrevious} disabled={!canNavigate} aria-label="Previous item" aria-keyshortcuts="ArrowLeft">
    <ChevronLeft />
  </Button>
  <div class="flex w-36 min-w-0 flex-col items-center gap-0.5 text-center sm:w-56">
    <p class="w-full truncate text-sm font-medium text-foreground" title={name ?? undefined}>
      {name ?? "No media loaded"}
    </p>
    <p class="text-xs tabular-nums text-muted-foreground">{position}</p>
  </div>
  <Button variant="outline" size="icon" class="rounded-full" onclick={onNext} disabled={!canNavigate} aria-label="Next item" aria-keyshortcuts="ArrowRight">
    <ChevronRight />
  </Button>
  <Button
    variant={selected ? "secondary" : "outline"}
    size="sm"
    class="rounded-full"
    onclick={onToggle}
    disabled={!canToggle}
    aria-pressed={selected}
    aria-keyshortcuts="Enter"
  >
    <Check data-icon="inline-start" />
    {selected ? "Selected" : "Select"}
  </Button>
</div>
