import { Preview } from "./Preview";
import { filetype_to_media_kind } from "../utils/media_kind";
import { ReceivedFile } from "../utils/localsend";
import { convertFileSrc } from "@tauri-apps/api/core";
export type ReceivedItem = ReceivedFile & {
  saved_at: string;
}

interface Props {
  items: ReceivedItem[];
  onClose: () => void;
  onClear: () => void;
}

export function ReceivedOverlay({ items, onClose, onClear }: Props) {
  return (
    <div className="received-overlay">
      <div className="overlay-bar">
        <span>Received ({items.length})</span>
        <div className="spacer" />
        <button onClick={onClear}>Clear</button>
        <button onClick={onClose}>Close (Esc)</button>
      </div>
      <div className="overlay-grid">
        {items.map((it) => (
          <Preview
            key={it.id}
            media={{
              src: convertFileSrc(it.saved_at),
              name: it.fileName,
              kind: filetype_to_media_kind(it.fileType),
            }}
            badge="received"
          />
        ))}
      </div>
    </div>
  );
}
