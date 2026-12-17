<script lang="ts">
  import type { Component, Snippet } from "svelte";

  type Props = {
    icon: Component<{ class?: string }>;
    title: string;
    description: string;
    action?: Snippet;
  };

  let { icon: Icon, title, description, action }: Props = $props();
</script>

<div
  class="flex size-full min-h-0 flex-col items-center justify-center gap-6 p-8 text-center"
>
  <div
    class="flex size-14 items-center justify-center rounded-2xl border bg-background text-muted-foreground"
  >
    <Icon class="size-6" />
  </div>
  <div class="flex max-w-sm flex-col gap-2">
    <p class="text-base font-semibold text-foreground">{title}</p>
    <p class="text-sm text-muted-foreground">{description}</p>
  </div>
  {@render action?.()}
</div>
