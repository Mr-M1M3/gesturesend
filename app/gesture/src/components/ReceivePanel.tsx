import {
  canPerformReceive,
  type ReceiveState,
  type ReceiveUiAction,
} from "../state/receive-machine";

interface Props {
  receive: ReceiveState;
  /** Fist seen; open palm now accepts. */
  onAction: (a: ReceiveUiAction) => void;
}

export function ReceivePanel({ receive, onAction }: Props) {
  if (receive.status === "idle") return null;
  const can = (a: ReceiveUiAction) => canPerformReceive(a, receive);
  const { from } = receive;

  return (
    <section className={`receive ${receive.status}`} aria-live="polite">
      {receive.status === "awaiting_approval" && (
        <>
          <div className="receive-title">{from.alias} is Sharing files</div>
          <div className="receive-meta">Fingerprint: {from.fingerprint}</div>
          <div className="receive-actions">
            <button
              disabled={!can("accept")}
              onClick={() => onAction("accept")}
            >
              Accept
            </button>
            <button
              disabled={!can("decline")}
              onClick={() => onAction("decline")}
            >
              Decline
            </button>
          </div>
        </>
      )}

      {receive.status === "receiving" && (
        <>
          <div className="receive-title">
            Receiving {from.alias}… {Math.round(receive.progress * 100)}%
          </div>
          <progress max={1} value={receive.progress} />
        </>
      )}

      {receive.status === "received" && (
        <>
          <div className="receive-title">Received {from.alias}</div>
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
          <div className="receive-title">Receive failed: {from.alias}</div>
          {receive.error.kind === "session_miss" ? (
            <div className="receive-meta">{receive.error.message}</div>
          ) : (
            <ul>
              {[...receive.error.file.entries()].map(([file, error]) => {
                return (
                  <>
                    <li className="receive-meta">
                      <p>{file.fileName}</p>
                      <span>{error}</span>
                    </li>
                  </>
                );
              })}
            </ul>
          )}
          <div className="receive-actions">
            <button onClick={() => onAction("dismiss")}>Dismiss</button>
          </div>
        </>
      )}
    </section>
  );
}

type Prop = {
  state: ReceiveState
}
export function RecvStatus({ state }: Prop) {
  return (
    <>
      <div>
        
      </div>
    </>
  )
}
