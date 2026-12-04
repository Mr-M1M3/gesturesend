import { MockBackend } from "./binding";
import type { TransferBackend } from "./transfer-backend";

// TODO: wire real backend
export const backend: TransferBackend = new MockBackend();
