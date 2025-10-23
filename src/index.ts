/**
 * Cloudflare Worker for Zero Trust Device Posture Log Processing
 *
 * This worker receives device posture logs from Cloudflare Logpush and
 * creates Jira tickets when device posture checks fail.
 */

import { DevicePostureLog } from "./types";
import { createJiraTicket } from "./jira";

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);

    // Health check endpoint
    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ status: "ok" }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    // Main logpush endpoint
    if (url.pathname === "/logpush" && request.method === "POST") {
      try {
        // Validate authentication token if configured
        const authHeader = request.headers.get("Authorization");
        if (
          env.LOGPUSH_SECRET &&
          authHeader !== `Bearer ${env.LOGPUSH_SECRET}`
        ) {
          return new Response("Unauthorized", { status: 401 });
        }

        // Parse the incoming logs (Logpush sends newline-delimited JSON)
        const body = await request.text();
        const logs = body
          .trim()
          .split("\n")
          .filter((line) => line.trim())
          .map((line) => JSON.parse(line) as DevicePostureLog);

        console.log(`Received ${logs.length} device posture logs`);

        // Filter for failed posture checks
        const failedChecks = logs.filter(
          (log) => log.PostureEvaluatedResult === false,
        );

        console.log(`Found ${failedChecks.length} failed posture checks`);

        // Process failed checks and create Jira tickets
        const results = await Promise.allSettled(
          failedChecks.map((log) => createJiraTicket(log, env)),
        );

        const successful = results.filter(
          (r) => r.status === "fulfilled",
        ).length;
        const failed = results.filter((r) => r.status === "rejected").length;

        return new Response(
          JSON.stringify({
            processed: logs.length,
            failed_checks: failedChecks.length,
            tickets_created: successful,
            tickets_failed: failed,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      } catch (error) {
        console.error("Error processing logs:", error);
        return new Response(
          JSON.stringify({
            error: "Failed to process logs",
            message: error instanceof Error ? error.message : "Unknown error",
          }),
          {
            status: 500,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
    }

    return new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
