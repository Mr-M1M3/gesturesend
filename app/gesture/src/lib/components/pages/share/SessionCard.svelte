<script lang="ts">
  import ShieldCheck from "@lucide/svelte/icons/shield-check";

  let { alias, fingerprint }: { alias: string; fingerprint: string } = $props();
</script>

<div
  class="flex size-full flex-col items-center justify-center gap-8 overflow-hidden rounded-2xl border bg-card p-8 text-center"
>
  <div class="relative flex size-16 shrink-0 items-center justify-center">
    <span
      class="absolute inset-0 rounded-full bg-primary/20 motion-safe:animate-ping"
    ></span>
    <span
      class="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground"
    >
      <ShieldCheck class="size-7" />
    </span>
  </div>
  <div class="flex min-w-0 flex-col gap-2">
    <p class="text-sm text-muted-foreground">Sharing as</p>
    <p class="break-all font-mono text-2xl font-semibold text-foreground">
      {alias}
    </p>
  </div>
  <div class="flex w-full max-w-md flex-col gap-2 rounded-xl bg-muted p-4">
    <p class="text-xs text-muted-foreground">Verification fingerprint</p>
    <p class="break-all font-mono text-sm text-foreground">{fingerprint}</p>
  </div>
  <p class="max-w-sm text-xs text-muted-foreground">
    Peers should confirm this fingerprint matches before accepting files.
  </p>
</div>
