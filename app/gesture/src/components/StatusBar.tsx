import type { ViewerAction } from "../config/gesture-config";
import { canPerform, type PerformContext, type TransferState } from "../state/transfer-machine";

interface Props {
  state: TransferState;
  ctx: PerformContext;
  onAction: (a: ViewerAction) => void;
}

function overall(s: Extract<TransferState, { status: "sending" }>): number {
  return Math.min(1, (s.current + s.progress) / s.paths.length);
}

function describe(s: TransferState): string {
  switch (s.status) {
    case "idle":
      return "Ready";
    case "selected":
      return `${s.paths.length} selected`;
    case "sending":
      return `Sending ${s.current + 1}/${s.paths.length}… ${Math.round(overall(s) * 100)}%`;
    case "done":
      return `Sent ${s.sent} file${s.sent === 1 ? "" : "s"}`;
    case "error":
      return `${s.failed.length} failed, ${s.sent} sent: ${s.failed[0].error}`;
  }
}

export function StatusBar({ state, ctx, onAction }: Props) {
  const can = (a: ViewerAction) => canPerform(a, state, ctx);
  const selCount = state.status === "selected" ? state.paths.length : 0;
  const isSel = state.status === "selected" && ctx.currentPath !== undefined && state.paths.includes(ctx.currentPath);
  const toggle: ViewerAction = isSel ? "unselect" : "select";

  return (
    <footer className="status">
      <span className={`pill ${state.status}`}>{describe(state)}</span>
      {state.status === "sending" && <progress max={1} value={overall(state)} />}
      <div className="spacer" />
      <button disabled={!can("previous")} onClick={() => onAction("previous")}>◀ Prev</button>
      <button disabled={!can("next")} onClick={() => onAction("next")}>Next ▶</button>
      <button disabled={!can(toggle)} onClick={() => onAction(toggle)}>
        {isSel ? "Unselect (Enter)" : "Select (Enter)"}
      </button>
      <button disabled={!can("send")} onClick={() => onAction("send")}>
        Send {selCount || ""} (Ctrl+Enter)
      </button>
      <button disabled={!can("clear")} onClick={() => onAction("clear")}>Clear (Esc)</button>
    </footer>
  );
}
