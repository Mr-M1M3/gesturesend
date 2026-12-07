import { start_sharing } from "../utils/localsend";
import { Result } from "ferric-oxide";

export async function sendFile(
  paths: string[],
): Promise<Result<string[], unknown>> {
  try {
    let addrs = await start_sharing(paths);
    return Result.Ok(addrs as string[]);
  } catch (error) {
    return Result.Err(error);
  }
}
