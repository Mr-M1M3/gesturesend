<script lang="ts" module>
  export type StatusTone = "idle" | "busy" | "live" | "success" | "error";
</script>

<script lang="ts">
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import LoaderCircle from "@lucide/svelte/icons/loader-circle";
  import Radio from "@lucide/svelte/icons/radio";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import { Badge } from "$lib/components/ui/badge";

  let { tone = "idle", label }: { tone?: StatusTone; label: string } = $props();

  const variant = $derived(
    tone === "live" || tone === "success"
      ? "default"
      : tone === "error"
        ? "destructive"
        : tone === "busy"
          ? "secondary"
          : "outline",
  );
</script>

<Badge {variant} class="w-fit gap-1.5 rounded-full px-3 py-1">
  {#if tone === "busy"}
    <LoaderCircle class="animate-spin motion-reduce:animate-none" />
  {:else if tone === "live"}
    <Radio />
  {:else if tone === "success"}
    <CircleCheck />
  {:else if tone === "error"}
    <TriangleAlert />
  {/if}
  {label}
</Badge>
