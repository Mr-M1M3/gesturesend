<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import UnknownFile from "@lucide/svelte/icons/file-question-mark";

  const cache = new Map<string, string | null>(); // path -> blob URL (null = failed)
  const LIMIT = 2; // max parallel ffmpeg runs
  let active = 0;
  const waiting: (() => void)[] = [];

  async function limited<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= LIMIT) await new Promise<void>((r) => waiting.push(r));
    active++;
    try {
      return await fn();
    } finally {
      active--;
      waiting.shift()?.();
    }
  }
  $effect(() => {
    if (cache.has(system_path)) {
      src = cache.get(system_path) ?? null;
      return;
    }
    const el = ref;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; // only generate for visible tiles
      io.disconnect();
      limited(() =>
        invoke<ArrayBuffer>("media_thumbnail", { path: system_path }),
      )
        .then((buf) => {
          const url = URL.createObjectURL(
            new Blob([buf], { type: "image/jpeg" }),
          );
          cache.set(system_path, url);
          if (!cancelled) src = url;
        })
        .catch(() => cache.set(system_path, null));
    });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  });

  let ref: HTMLSpanElement | null = null;

  type Props = {
    system_path: string;
    name: string;
  };

  let { system_path, name }: Props = $props();
  let src = $derived(cache.get(system_path) ?? null);
</script>

<span bind:this={ref} class="media-thumb">
  {#if src}
    <img {src} alt={name} />
  {:else}
    <div>
      <UnknownFile />
    </div>
  {/if}
</span>
