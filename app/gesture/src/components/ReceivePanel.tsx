import {
  canPerformReceive,
  type ReceiveState,
  type ReceiveUiAction,
} from "../state/receive-machine";

interface Props {
  receive: ReceiveState;
  /** Fist seen; open palm now accepts. */
  armed: boolean;
  /** Camera + model both working, so gesture hints make sense. */
  gesturesActive: boolean;
  onAction: (a: ReceiveUiAction) => void;
}

function fmtSize(n?: number): string {
  if (n === undefined) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

export function ReceivePanel({
  receive,
  armed,
  gesturesActive,
  onAction,
}: Props) {
  if (receive.status === "idle") return null;
  const can = (a: ReceiveUiAction) => canPerformReceive(a, receive);
  const { offer } = receive;
  const meta = [
    offer.from ? `from ${offer.from}` : "",
    fmtSize(offer.sizeBytes),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className={`receive ${receive.status}`} aria-live="polite">
      {receive.status === "offered" && (
        <>
          <div className="receive-title">Incoming file: {offer.name}</div>
          {meta && <div className="receive-meta">{meta}</div>}
          {gesturesActive && (
            <div className={`receive-hint${armed ? " armed" : ""}`}>
              {armed
                ? "Fist detected. Now open your palm to accept."
                : "Close your fist, then open your palm to accept."}
            </div>
          )}
          <div className="receive-actions">
            <button
              disabled={!can("accept")}
              onClick={() => onAction("accept")}
            >
              Accept (Enter)
            </button>
            <button
              disabled={!can("decline")}
              onClick={() => onAction("decline")}
            >
              Decline (Esc)
            </button>
          </div>
        </>
      )}

      {receive.status === "receiving" && (
        <>
          <div className="receive-title">
            Receiving {offer.name}… {Math.round(receive.progress * 100)}%
          </div>
          <progress max={1} value={receive.progress} />
        </>
      )}

      {receive.status === "received" && (
        <>
          <div className="receive-title">Received {offer.name}</div>
          {receive.savedPath && (
            <div className="receive-meta">{receive.savedPath}</div>
          )}
          {!receive.savedPath && receive.message && (
            <div className="receive-meta">{receive.message}</div>
          )}
          <div className="receive-actions">
            <button onClick={() => onAction("dismiss")}>Dismiss</button>
          </div>
        </>
      )}

      {receive.status === "error" && (
        <>
          <div className="receive-title">Receive failed: {offer.name}</div>
          <div className="receive-meta">{receive.message}</div>
          <div className="receive-actions">
            <button onClick={() => onAction("dismiss")}>Dismiss</button>
          </div>
        </>
      )}
    </section>
  );
}
