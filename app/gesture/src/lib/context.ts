import { createContext } from "svelte";
import type { LocalSend } from "./localsend";
type Context = {
  localsend: LocalSend;
};
export const [getContext, setContext] = createContext<Context>();
