import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { IsString, MaxLength } from "class-validator";
import { createHash } from "node:crypto";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { requireTenantId } from "../common/tenant.util";
import { PrismaService } from "../prisma/prisma.service";

class Ticket {
  @IsString() @MaxLength(2048) token!: string;
}
class Accept extends Ticket {
  @IsString() @MaxLength(120) name!: string;
}
@Controller("quotes")
export class QuotesController {
  constructor(
    private db: PrismaService,
    private jwt: JwtService,
  ) {}
  private async offer(id: string) {
    const tenantId = requireTenantId();
    const booking = await this.db.booking.findFirst({
      where: {
        id,
        tenantId,
        source: "MANUAL",
        isDeleted: false,
        isTest: false,
        statusKey: "pending",
        signedAt: null,
        collectedMinor: 0,
        endDate: { gte: new Date(new Date().toISOString().slice(0, 10)) },
      },
      select: {
        bookingNo: true,
        startDate: true,
        endDate: true,
        totalMinor: true,
        remainingMinor: true,
        currency: true,
        updatedAt: true,
        items: { select: { quantity: true, nameSnapshot: true }, orderBy: { id: "asc" } },
      },
    });
    const store = await this.db.store.findFirst({
      where: { tenantId, visibility: "LIVE" },
      select: { agreement: true },
      orderBy: { createdAt: "asc" },
    });
    if (!booking || !store)
      throw new NotFoundException(
        "This quote requires a live shop and an unsigned pending reservation",
      );
    const terms =
      store.agreement ||
      "I accept the listed rental dates and charges and will arrange payment directly with the merchant.";
    return {
      ...booking,
      terms,
      version: createHash("sha256")
        .update(JSON.stringify([booking, terms]))
        .digest("hex"),
    };
  }
  @Post(":id/issue")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff")
  async issue(@Param("id") id: string) {
    const { version } = await this.offer(id);
    return {
      token: this.jwt.sign(
        { purpose: "quote", id, tenantId: requireTenantId(), version },
        { expiresIn: "7d" },
      ),
    };
  }
  private verify(token: string) {
    try {
      const data = this.jwt.verify(token);
      if (data.purpose === "quote" && data.tenantId === requireTenantId())
        return data as { id: string; version: string };
    } catch {}
    throw new BadRequestException("Request a new quote link");
  }
  @Post("review")
  async review(@Body() body: Ticket) {
    const ticket = this.verify(body.token);
    const offer = await this.offer(ticket.id);
    if (offer.version !== ticket.version)
      throw new ConflictException("The quote changed. Request a new link.");
    return offer;
  }
  @Post("accept")
  async accept(@Body() body: Accept) {
    const ticket = this.verify(body.token);
    const offer = await this.review(body);
    if (!body.name.trim()) throw new BadRequestException("Enter your full name");
    const result = await this.db.booking.updateMany({
      where: {
        id: ticket.id,
        tenantId: requireTenantId(),
        updatedAt: offer.updatedAt,
        signedAt: null,
        statusKey: "pending",
      },
      data: { signedAt: new Date(), signedTerms: offer.terms, signedName: body.name.trim() },
    });
    if (!result.count) throw new ConflictException("This quote has changed");
    return { accepted: true };
  }
}
