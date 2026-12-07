import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

export interface RpcErrorLike {
  code?: string | null;
  message?: string | null;
}

/**
 * Type guard for plain non-null, non-array object records returned in JSONB RPC payloads.
 */
export function isPlainRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MISSING_RPC_MESSAGE_PATTERN =
  /(?:could not find the function|schema cache|function .* does not exist)/i;

/**
 * Returns `true` when a Supabase `.rpc(...)` error indicates the SQL function
 * is absent from the target database or PostgREST schema cache (e.g. `PGRST202` / `42883`).
 */
export function isMissingRpcError(
  error: RpcErrorLike | null | undefined,
): boolean {
  if (!error) {
    return false;
  }
  if (error.code === "PGRST202" || error.code === "42883") {
    return true;
  }
  return Boolean(
    error.message && MISSING_RPC_MESSAGE_PATTERN.test(error.message),
  );
}

type PublicFunctionName = keyof Database["public"]["Functions"] & string;

export type OptionalRpcResult<T> =
  | { status: "ok"; data: T }
  | { status: "unavailable" }
  | { status: "error"; message: string };

/**
 * Invokes a typed Supabase RPC when `.rpc` is present on `client`, treating
 * missing-function errors (`PGRST202` / `42883`) as `"unavailable"` so callers
 * can transparently fall back to TypeScript queries.
 */
export async function invokeOptionalRpc<FnName extends PublicFunctionName>(
  client: SupabaseClient<Database>,
  fnName: FnName,
  args: Database["public"]["Functions"][FnName]["Args"],
): Promise<
  OptionalRpcResult<Database["public"]["Functions"][FnName]["Returns"]>
> {
  if (typeof client.rpc !== "function") {
    return { status: "unavailable" };
  }

  const { data, error } = await client.rpc(fnName, args);
  if (error) {
    if (isMissingRpcError(error)) {
      return { status: "unavailable" };
    }
    return { status: "error", message: error.message ?? "Unknown RPC error" };
  }

  if (data === null || data === undefined) {
    return { status: "unavailable" };
  }

  return {
    status: "ok",
    data: data as Database["public"]["Functions"][FnName]["Returns"],
  };
}
