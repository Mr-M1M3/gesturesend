<script lang="ts">
  let { progress, label }: { progress: number; label: string } = $props();

  const r = 26;
  const c = 2 * Math.PI * r;
</script>

<div
  class="ring"
  role="progressbar"
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={Math.round(progress * 100)}
>
  <svg viewBox="0 0 64 64" width="64" height="64">
    <circle class="ring-bg" cx="32" cy="32" {r} />
    <circle
      class="ring-fg"
      cx="32"
      cy="32"
      {r}
      stroke-dasharray={c}
      stroke-dashoffset={c * (1 - progress)}
      transform="rotate(-90 32 32)"
    />
  </svg>
  <span>{label}</span>
</div>