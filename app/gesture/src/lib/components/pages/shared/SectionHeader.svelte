<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    title: string;
    description?: string;
    badge?: Snippet;
    aside?: Snippet;
  };

  let { title, description, badge, aside }: Props = $props();
</script>

<header class="flex shrink-0 items-start justify-between gap-6">
  <div
    role="status"
    aria-live="polite"
    aria-atomic="true"
    class="flex min-w-0 flex-col gap-2"
  >
    {@render badge?.()}
    <h2 class="truncate text-2xl font-semibold tracking-tight text-foreground">
      {title}
    </h2>
    {#if description}
      <p class="line-clamp-2 max-w-prose text-sm text-muted-foreground">
        {description}
      </p>
    {/if}
  </div>
  {#if aside}
    <div class="flex shrink-0 items-center gap-2">{@render aside()}</div>
  {/if}
</header>
