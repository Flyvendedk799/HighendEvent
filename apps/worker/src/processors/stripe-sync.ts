import type { Job } from "bullmq";
import type { StripeSyncJobData } from "../queues.js";

/** Only signed webhook updates and explicit operator changes may alter billing state. */
export async function processStripeSync(_job: Job<StripeSyncJobData>) {
  return { skipped: true, reason: "Provider polling is disabled" };
}
