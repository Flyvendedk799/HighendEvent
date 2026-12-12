import { PrismaService } from "../prisma/prisma.service";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import type { JwtPayload } from "./password";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly db: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? "dev-secret-change-me",
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    if (!payload.sub) throw new UnauthorizedException();
    if (payload.role === "platform") {
      const operator = await this.db.platformUser.findFirst({
        where: { id: payload.sub, isActive: true },
      });
      if (!operator) throw new UnauthorizedException();
      return payload;
    }
    if (!payload.tenantId) throw new UnauthorizedException();
    const where = {
      id: payload.sub,
      tenantId: payload.tenantId,
      isActive: true,
      tenant: { isSuspended: false },
    };
    if (payload.role === "customer") {
      if (
        !(await this.db.customer.findFirst({
          where: {
            ...where,
            isGuest: false,
            tenant: { isSuspended: false, stores: { some: { visibility: "LIVE" } } },
          },
          select: { id: true },
        }))
      )
        throw new UnauthorizedException();
      return payload;
    }
    const staff = await this.db.staffUser.findFirst({ where, select: { role: true } });
    if (!staff || payload.role !== "staff") throw new UnauthorizedException();
    return { ...payload, staffRole: staff.role };
  }
}
