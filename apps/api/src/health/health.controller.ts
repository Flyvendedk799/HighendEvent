import { Controller, Get, Query, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("domain")
  async authorizeDomain(@Query("domain") domain?: string) {
    if (
      !domain ||
      !(await this.prisma.customDomain.findFirst({
        where: {
          hostname: domain.toLowerCase(),
          verified: true,
          tenant: { isSuspended: false },
        },
        select: { id: true },
      }))
    )
      throw new NotFoundException();
    return { ok: true };
  }

  @Get()
  async check() {
    let db = "ok";
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      db = "error";
    }
    return { status: db === "ok" ? "ok" : "degraded", db, ts: new Date().toISOString() };
  }
}
