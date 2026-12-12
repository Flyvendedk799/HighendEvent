import { Queue, QueueEvents } from "bullmq";
import {
  ServiceUnavailableException,
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsIn, IsInt, IsOptional, IsString, Min, Max, MaxLength, MinLength } from "class-validator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles, StaffRoles } from "../auth/roles.decorator";
import { requireTenantId } from "../common/tenant.util";
import { PrismaService } from "../prisma/prisma.service";

class Entry {
  @IsIn(["payment", "refund", "cost", "credit", "release_deposit"]) kind!: string;
  @IsInt() @Min(1) @Max(1000000000) amountMinor!: number;
  @IsString() @MinLength(2) @MaxLength(80) reference!: string;
}
class Asset {
  @IsString() productId!: string;
  @IsString() @MinLength(1) @MaxLength(100) serial!: string;
}
class Assign {
  @IsOptional() @IsString() bookingId?: string;
}
@Controller("desk")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("staff")
export class RentalDeskController {
  constructor(private readonly db: PrismaService) {}

  @Get("dispatch")
  dispatch(@Query("day") day: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)))
      throw new BadRequestException("Choose a date");
    const start = new Date(day),
      end = new Date(start.getTime() + 86400000);
    const range = { gte: start, lt: end };
    return this.db.booking.findMany({
      where: {
        tenantId: requireTenantId(),
        isTest: false,
        isDeleted: false,
        statusKey: { in: ["pending", "deposit_paid", "fully_paid", "out_for_delivery"] },
        OR: [{ startDate: range }, { endDate: range }],
      },
      select: {
        id: true,
        bookingNo: true,
        startDate: true,
        endDate: true,
        customerName: true,
        phone: true,
        address: true,
        zipCode: true,
        city: true,
        deliveryType: true,
        items: { select: { quantity: true, nameSnapshot: true } },
        assignedUnits: { select: { serial: true } },
      },
      orderBy: [{ zipCode: "asc" }, { address: "asc" }],
    });
  }
  @Get("assets")
  assets() {
    return this.db.productUnit.findMany({
      where: { product: { tenantId: requireTenantId() } },
      include: { product: { select: { name: true } }, booking: { select: { bookingNo: true } } },
      orderBy: { serial: "asc" },
    });
  }
  @Post("assets")
  add(@Body() input: Asset) {
    const tenantId = requireTenantId();
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId} FOR UPDATE`;
      const product = await tx.product.findFirst({
        where: { id: input.productId, tenantId },
        include: { units: true },
      });
      if (!product) throw new NotFoundException();
      if (
        !input.serial.trim() ||
        product.units.length >= product.stockQty ||
        product.units.some((u) => u.serial === input.serial.trim())
      )
        throw new ConflictException("Use a unique serial within the product's stock quantity");
      return tx.productUnit.create({
        data: { productId: product.id, serial: input.serial.trim() },
      });
    });
  }
  @Post("assets/:id")
  assign(@Param("id") id: string, @Body() input: Assign) {
    const tenantId = requireTenantId();
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId} FOR UPDATE`;
      const unit = await tx.productUnit.findFirst({ where: { id, product: { tenantId } } });
      if (!unit) throw new NotFoundException();
      if (input.bookingId) {
        const line = await tx.bookingItem.findFirst({
          include: { booking: true },
          where: {
            productId: unit.productId,
            bookingId: input.bookingId,
            booking: {
              tenantId,
              isDeleted: false,
              isTest: false,
              statusKey: { in: ["pending", "deposit_paid", "fully_paid", "out_for_delivery"] },
            },
          },
        });
        if (
          line &&
          (await tx.blackoutDate.findFirst({
            where: {
              unitId: id,
              startDate: { lte: line.booking.endDate },
              endDate: { gte: line.booking.startDate },
            },
          }))
        )
          throw new ConflictException("This unit is scheduled for maintenance");
        const assigned = await tx.productUnit.count({
          where: { productId: unit.productId, bookingId: input.bookingId },
        });
        if (!line || !unit.isActive || unit.bookingId || assigned >= line.quantity)
          throw new ConflictException("Check the booking, asset availability and quantity");
      }
      return tx.productUnit.update({ where: { id }, data: { bookingId: input.bookingId || null } });
    });
  }
  @Get("activity")
  @StaffRoles("OWNER", "MANAGER")
  activity() {
    return this.db.auditLog.findMany({
      where: { tenantId: requireTenantId() },
      select: { id: true, actorId: true, actorType: true, action: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 150,
    });
  }
  @Get("journal")
  @StaffRoles("OWNER", "MANAGER")
  journal() {
    return this.db.billingEvent.findMany({
      where: { tenantId: requireTenantId() },
      orderBy: { createdAt: "desc" },
      include: { booking: { select: { bookingNo: true } } },
    });
  }
  @Get("documents/:id/pdf")
  async download(@Param("id") id: string, @Query("kind") kind: string) {
    if (!["invoice", "receipt", "packing", "agreement"].includes(kind))
      throw new BadRequestException();
    const tenantId = requireTenantId();
    if (
      !(await this.db.booking.findFirst({
        where: { tenantId, id, isDeleted: false, isTest: false },
        select: { id: true },
      }))
    )
      throw new NotFoundException();
    const url = process.env.REDIS_URL;
    if (!url)
      throw new ServiceUnavailableException(
        "Use Print / Save PDF while the document queue is offline",
      );
    const connection = { url, connectTimeout: 3000, maxRetriesPerRequest: 1 };
    const queue = new Queue("pdf", { connection });
    const events = new QueueEvents("pdf", { connection: { url } });
    try {
      const job = await queue.add(
        kind,
        { tenantId, bookingId: id, kind },
        { removeOnComplete: { age: 60 }, removeOnFail: true },
      );
      try {
        return await job.waitUntilFinished(events, 15000);
      } finally {
        await job.remove().catch(() => undefined);
      }
    } finally {
      await Promise.allSettled([queue.close(), events.close()]);
    }
  }
  @Get("documents/:id")
  async document(@Param("id") id: string) {
    const booking = await this.db.booking.findFirst({
      where: { id, tenantId: requireTenantId() },
      include: {
        billingEvents: { orderBy: { createdAt: "asc" } },
        items: true,
        assignedUnits: true,
      },
    });
    if (!booking) throw new NotFoundException("Booking not found");
    return booking;
  }
  @Post("documents/:id")
  @StaffRoles("OWNER", "MANAGER")
  record(@Param("id") id: string, @Body() entry: Entry) {
    const tenantId = requireTenantId();
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId} FOR UPDATE`;
      const b = await tx.booking.findFirst({
        where: { id, tenantId, isTest: false, isDeleted: false },
        include: { billingEvents: true },
      });
      if (!b) throw new NotFoundException("Active booking required");
      const ref = entry.reference.trim();
      if (!ref || (await tx.billingEvent.findFirst({ where: { tenantId, reference: ref } })))
        throw new ConflictException("Enter a new transaction reference");
      const amount = entry.amountMinor;
      const credits = b.billingEvents
        .filter((e) => e.kind === "credit")
        .reduce((n, e) => n + e.amountMinor, 0);
      const due = b.totalMinor + b.damageFeeMinor - credits;
      const paid = b.collectedMinor - b.refundedMinor;
      if (entry.kind === "release_deposit") {
        if (
          !["returned_good", "returned_damaged"].includes(b.statusKey) ||
          b.depositRefunded ||
          amount > b.depositMinor ||
          amount > paid ||
          b.depositMinor > due ||
          amount !== b.depositMinor - Math.min(b.depositMinor, b.damageFeeMinor)
        ) {
          throw new BadRequestException(
            "Return the rental first and refund the deposit less recorded damage",
          );
        }
        if (await tx.billingEvent.findFirst({ where: { tenantId, reference: "CN-" + ref } }))
          throw new ConflictException("Credit reference already used");
        await tx.billingEvent.create({
          data: {
            kind: "credit",
            amountMinor: b.depositMinor,
            reference: "CN-" + ref,
            tenantId,
            bookingId: id,
            currency: b.currency,
          },
        });
        await tx.booking.update({
          where: { id },
          data: {
            depositRefunded: true,
            statusKey: "deposit_refunded",
            refundedMinor: { increment: amount },
            remainingMinor: Math.max(0, due - b.depositMinor - paid + amount),
          },
        });
        return tx.billingEvent.create({
          data: {
            kind: "refund",
            amountMinor: amount,
            reference: ref,
            tenantId,
            bookingId: id,
            currency: b.currency,
          },
        });
      }
      if (
        (entry.kind === "payment" && amount > due - paid) ||
        (entry.kind === "credit" && amount > due) ||
        (entry.kind === "refund" && amount > paid)
      ) {
        throw new BadRequestException(
          "Amount exceeds the outstanding balance, invoice or collected funds",
        );
      }
      const collectedMinor = b.collectedMinor + (entry.kind === "payment" ? amount : 0);
      const refundedMinor = b.refundedMinor + (entry.kind === "refund" ? amount : 0);
      const remainingMinor = Math.max(
        0,
        due - (entry.kind === "credit" ? amount : 0) - collectedMinor + refundedMinor,
      );
      if (entry.kind !== "cost") {
        await tx.booking.update({
          where: { id },
          data: {
            collectedMinor,
            refundedMinor,
            remainingMinor,
            ...(entry.kind === "payment" &&
            remainingMinor === 0 &&
            ["pending", "deposit_paid"].includes(b.statusKey)
              ? { statusKey: "fully_paid" }
              : {}),
          },
        });
      }
      return tx.billingEvent.create({
        data: { ...entry, reference: ref, tenantId, bookingId: id, currency: b.currency },
      });
    });
  }
}
