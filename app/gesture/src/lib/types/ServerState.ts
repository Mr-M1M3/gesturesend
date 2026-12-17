export type ServerInfo = {
  alias: string;
  fingerprint: string;
};
export type ServerState =
  | { status: "idle" }
  | { status: "starting_server" }
  | {
      status: "sharing";
      info: {
        alias: string;
        fingerprint: string;
      };
    }
  | { status: "stopping_server" };
