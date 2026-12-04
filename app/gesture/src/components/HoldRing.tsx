interface Props {
  progress: number;
  label: string;
}

export function HoldRing({ progress, label }: Props) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
      <svg viewBox="0 0 64 64" width="64" height="64">
        <circle className="ring-bg" cx="32" cy="32" r={r} />
        <circle
          className="ring-fg"
          cx="32"
          cy="32"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <span>{label}</span>
    </div>
  );
}
