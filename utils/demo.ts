// Development-only demo student, so screens can be tested without typing through sign-up.
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

export const DEMO_MOBILE = "9000000001";
export const DEMO_PASSWORD = "emotify-demo-only";

/** Creates the demo student if needed and marks onboarding and screening done. */
export async function prepareDemoStudent() {
  const client = new ConvexHttpClient(process.env.EXPO_PUBLIC_CONVEX_URL!);
  const credentials = { mobile_number: DEMO_MOBILE, password: DEMO_PASSWORD };
  // Returns an "already registered" error on later runs, which is fine.
  await client.mutation(api.users.registerStudent, { full_name: "Demo Student", ...credentials });
  const session = await client.mutation(api.users.login, credentials);
  if (!session.token || !session.user) throw new Error(session.error || "Demo sign-in failed");
  client.setAuth(session.token);
  await client.mutation(api.users.completeOnboarding, {
    alias: "Demo",
    age: 20,
    campus: "Demo campus",
    department: "Demo department",
    consentVersion: "demo",
    consentTimestamp: Date.now(),
  });
  await client.mutation(api.users.markScreeningComplete, { clerkId: String(session.user.id) });
}
