import "server-only";
import { randomBytes } from "crypto";

/** Token URL-safe (~43 chars) para painel de TV. */
export function generateTvPublicToken(): string {
  return randomBytes(32).toString("base64url");
}
