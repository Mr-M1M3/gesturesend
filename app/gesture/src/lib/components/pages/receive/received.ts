import type { DiscoveredDevice } from "$lib/types/DiscoveredDevice";
import type { SavedFile } from "@/types/ReceivedFile";
import { filetype_to_media_kind } from "$lib/media-kind";

/** One saved file joined with the device it came from and when it was saved. */
export type Receipt = { device: DiscoveredDevice; file: SavedFile; receivedAt: number };
export type SortKey = "newest" | "oldest" | "name-asc" | "name-desc";
export type ReceiptGroup = { key: string; alias: string; items: Receipt[] };
export type DeviceSummary = {
  key: string;
  device: DiscoveredDevice;
  lastReceivedAt: number | null;
  receipts: Receipt[];
};
export type ReceiptFormat = {
  bytes: (n: number) => string;
  savedAt: (v: string) => string;
  short: (v: string) => string;
  ext: (name: string) => string;
};

/** Device identity used for every join. */

export const kindOf = (r: Receipt) => filetype_to_media_kind(r.file.fileType) ?? "other";

const sorters: Record<SortKey, (a: Receipt, b: Receipt) => number> = {
  newest: (a, b) => b.receivedAt - a.receivedAt,
  oldest: (a, b) => a.receivedAt - b.receivedAt,
  "name-asc": (a, b) => a.file.fileName.localeCompare(b.file.fileName),
  "name-desc": (a, b) => b.file.fileName.localeCompare(a.file.fileName),
};

/** Filter options built from the data actually received. */
export function facets(receipts: Receipt[]) {
  const devices = new Map<string, string>();
  const kinds = new Set<string>();
  for (const r of receipts) {
    devices.set(r.device.fingerprint, r.device.alias);
    kinds.add(kindOf(r));
  }
  return {
    devices: [...devices].map(([key, label]) => ({ key, label })),
    kinds: [...kinds].sort(),
  };
}

/** Filter → sort → group by device. Never mutates `receipts`. Empty filter = all. */
export function groupReceipts(
  receipts: Receipt[],
  f: { devices: ReadonlySet<string>; kinds: ReadonlySet<string>; sort: SortKey },
): ReceiptGroup[] {
  const visible = receipts
    .filter(
      (r) =>
        (f.devices.size === 0 || f.devices.has(r.device.fingerprint)) &&
        (f.kinds.size === 0 || f.kinds.has(kindOf(r))),
    )
    .sort(sorters[f.sort]);
  const groups = new Map<string, ReceiptGroup>();
  for (const r of visible) {
    const key = r.device.fingerprint;
    const group = groups.get(key) ?? { key, alias: r.device.alias, items: [] };
    group.items.push(r);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** One entry per device in history (most recent first), joined with its receipts. */
export function summarizeHistory(history: DiscoveredDevice[], receipts: Receipt[]): DeviceSummary[] {
  const byKey = new Map<string, DeviceSummary>();
  for (const device of [...history].reverse()) {
    const key = device.fingerprint;
    if (byKey.has(key)) continue;
    const mine = receipts.filter((r) => r.device.fingerprint === key);
    const lastReceivedAt = mine.length ? Math.max(...mine.map((r) => r.receivedAt)) : null;
    byKey.set(key, { key, device, receipts: mine, lastReceivedAt });
  }
  return [...byKey.values()];
}