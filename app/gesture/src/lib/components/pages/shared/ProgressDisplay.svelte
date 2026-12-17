<script lang="ts">
  import { Progress } from "$lib/components/ui/progress";
  import { cn } from "$lib/utils";

  type Props = {
    /** 0..100 */
    value: number;
    label: string;
    /** Fill from the right edge (used for "unselect" holds). */
    reverse?: boolean;
    class?: string;
  };

  let { value, label, reverse = false, class: className }: Props = $props();

  const pct = $derived(
    Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : 0,
  );
</script>

<div class={cn("flex w-full flex-col gap-2", className)}>
  <div class="flex items-baseline justify-between gap-4 text-sm">
    <span class="truncate font-medium text-foreground">{label}</span>
    <span class="font-semibold tabular-nums text-muted-foreground">{pct}%</span>
  </div>
  <Progress
    value={pct}
    aria-label={label}
    aria-valuetext="{pct}%"
    class={cn("h-2", reverse && "rotate-180")}
  />
</div>
