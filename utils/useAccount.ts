import { useMemo } from "react";
import { useQueries } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";

/**
 * The signed-in user's record. While a session is ending (sign-out, or a sign-in on another device)
 * the server rejects this query; useQuery would throw that on screen, so it reads as "not loaded"
 * and the root layout takes the user to sign-in.
 */
export function useAccount(args: { clerkId: string } | "skip"): FunctionReturnType<typeof api.users.getByClerkId> | undefined {
  const clerkId = args === "skip" ? null : args.clerkId;
  const queries = useMemo(
    (): Parameters<typeof useQueries>[0] => (clerkId ? { account: { query: api.users.getByClerkId, args: { clerkId } } } : {}),
    [clerkId]
  );
  const result = useQueries(queries).account;
  return result instanceof Error ? undefined : result;
}
