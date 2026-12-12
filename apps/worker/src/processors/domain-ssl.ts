import { connect } from "node:tls";
import type { Job } from "bullmq";
import { prisma } from "@rentora/db";
import type { DomainSslJobData } from "../queues.js";

// Only dial the configured edge. The verified tenant hostname supplies SNI, never a network destination.
export async function provisionDomain(data: DomainSslJobData) {
  const edge = process.env.TLS_EDGE_HOST;
  if (!edge) throw new Error("TLS_EDGE_HOST is not configured");
  const where = {
    id: data.domainId,
    tenantId: data.tenantId,
    hostname: data.hostname,
    verified: true,
    tenant: { isSuspended: false },
  };
  if (!(await prisma.customDomain.findFirst({ where }))) return;
  await new Promise<void>((resolve, reject) => {
    const socket = connect({
      host: edge,
      port: 443,
      servername: data.hostname,
      rejectUnauthorized: true,
    });
    socket.once("secureConnect", () => {
      socket.end();
      resolve();
    });
    socket.once("error", reject);
    socket.setTimeout(60000, () => socket.destroy(new Error("Certificate provisioning timed out")));
  });
  await prisma.customDomain.updateMany({ where, data: { sslStatus: "active" } });
}
export async function processDomainSsl(job: Job<DomainSslJobData>) {
  await provisionDomain(job.data);
  return { ok: true };
}
