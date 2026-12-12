import { prisma } from "@rentora/db";
import { Queue } from "bullmq";
import type { Redis } from "ioredis";
import { QUEUE_NAMES, DEFAULT_JOB_OPTIONS } from "./queues.js";
import { provisionDomain } from "./processors/domain-ssl.js";

const day = (date: Date) => date.toISOString().slice(0, 10);
export function schedules(connection: Redis) {
  const queue = new Queue(QUEUE_NAMES.email, {
    connection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      if (process.env.ALARENT_REMINDERS === "true") {
        const now = new Date();
        const bookings = await prisma.booking.findMany({
          where: {
            isDeleted: false,
            isTest: false,
            tenant: { isSuspended: false },
            statusKey: { in: ["pending", "deposit_paid", "fully_paid", "out_for_delivery"] },
            OR: [
              { startDate: { gte: new Date(+now - 86400000), lte: new Date(+now + 3 * 86400000) } },
              { statusKey: "out_for_delivery" },
            ],
          },
          include: { tenant: { select: { stores: { take: 1, select: { timezone: true } } } } },
        });
        for (const b of bookings) {
          const zone = b.tenant.stores[0]?.timezone ?? "UTC";
          let today: string;
          try {
            today = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now);
          } catch {
            continue;
          }
          const tomorrow = day(new Date(Date.parse(today) + 86400000));
          const messages: [string, string][] = [];
          if (day(b.startDate) === tomorrow && b.statusKey !== "out_for_delivery") {
            messages.push([
              "start",
              b.deliveryType === "PICKUP"
                ? "Your rental is ready for pickup tomorrow."
                : "Your delivery is scheduled for tomorrow.",
            ]);
            if (b.remainingMinor > 0)
              messages.push([
                "balance",
                "Please contact the store to arrange your outstanding balance of " +
                  b.currency +
                  " " +
                  (b.remainingMinor / 100).toFixed(2) +
                  ".",
              ]);
          }
          if (b.statusKey === "out_for_delivery") {
            if (day(b.endDate) === tomorrow)
              messages.push(["return", "Your rental is due back tomorrow."]);
            if (day(b.endDate) < today)
              messages.push([
                "overdue",
                "Your rental is overdue. Please contact the store to arrange its return.",
              ]);
          }
          for (const [kind, text] of messages) {
            const id = [b.id, kind, day(b.startDate), day(b.endDate)].join("-");
            if (b.remindersSent.includes(id)) continue;
            await queue.add(
              "rental-reminder",
              {
                tenantId: b.tenantId,
                to: b.email,
                subject: "Rental reminder · " + b.bookingNo,
                html: "<p>" + text.replaceAll("&", "&amp;").replaceAll("<", "&lt;") + "</p>",
              },
              { jobId: id },
            );
            await prisma.booking.updateMany({
              where: { id: b.id, NOT: { remindersSent: { has: id } } },
              data: { remindersSent: { push: id } },
            });
          }
        }
      }
      if (process.env.TLS_EDGE_HOST) {
        const domains = await prisma.customDomain.findMany({
          where: { verified: true, sslStatus: "provisioning", tenant: { isSuspended: false } },
          take: 50,
          orderBy: { updatedAt: "asc" },
        });
        for (const d of domains) {
          try {
            await provisionDomain({ domainId: d.id, tenantId: d.tenantId, hostname: d.hostname });
          } catch {
            await prisma.customDomain.updateMany({
              where: { id: d.id },
              data: { updatedAt: new Date() },
            });
            console.warn("[domain-ssl] provisioning pending", d.id);
          }
        }
      }
    } catch (e) {
      console.error("[schedules] failed", e instanceof Error ? e.message : "unknown");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(() => void tick(), 15 * 60 * 1000);
  void tick();
  return async () => {
    clearInterval(timer);
    await queue.close();
  };
}
