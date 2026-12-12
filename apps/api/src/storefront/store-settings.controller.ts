import { SaveDesignDto } from "./design.dto";
import { JwtService } from "@nestjs/jwt";
import { requireTenantId } from "../common/tenant.util";
import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { PaymentModel, TaxMode } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { StoreSettingsService } from "./store-settings.service";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles, StaffRoles, ADMIN_STAFF_ROLES } from "../auth/roles.decorator";

class StoreSettingsDto {
  @IsOptional() @IsIn(["LIVE", "DRAFT", "MAINTENANCE"]) visibility?: string;
  @IsOptional() @IsString() @MaxLength(10000) agreement?: string;
  @IsOptional()
  @IsIn(["general", "events", "tools", "equipment", "bikes", "furniture"])
  industry?: string;
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsString() tagline?: string;
  @IsOptional() @IsString() localeDefault?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) locales?: string[];
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @IsEnum(TaxMode) taxMode?: TaxMode;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000) taxPercentBps?: number;
  @IsOptional() @IsEnum(PaymentModel) paymentModel?: PaymentModel;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000) depositPercentBps?: number;
  @IsOptional() @IsString() logoUrl?: string;
  @IsOptional() @IsString() faviconUrl?: string;
  @IsOptional() @IsObject() brandColors?: Record<string, string>;
  @IsOptional() @IsObject() fonts?: Record<string, string>;
  @IsOptional() @IsString() supportEmail?: string;
  @IsOptional() @IsString() supportPhone?: string;
  @IsOptional() @IsString() seoTitle?: string;
  @IsOptional() @IsString() seoDescription?: string;
}

class ThemeDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsObject() tokens?: Record<string, string>;
}

@Controller("store")
export class StoreSettingsController {
  constructor(
    private readonly settings: StoreSettingsService,
    private readonly jwt: JwtService,
  ) {}

  @Get("preview")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff")
  preview() {
    return {
      token: this.jwt.sign({ role: "preview", tenantId: requireTenantId() }, { expiresIn: "20m" }),
    };
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff", "platform")
  get() {
    return this.settings.get();
  }

  @Get("go-live")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff", "platform")
  goLive() {
    return this.settings.goLiveChecklist();
  }

  @Patch()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff", "platform")
  @StaffRoles(...ADMIN_STAFF_ROLES)
  update(@Body() body: StoreSettingsDto) {
    return this.settings.update(body);
  }

  @Patch("design")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff")
  @StaffRoles(...ADMIN_STAFF_ROLES)
  design(@Body() body: SaveDesignDto) {
    return this.settings.saveDesign(body);
  }

  @Patch("theme")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff", "platform")
  updateTheme(@Body() body: ThemeDto) {
    return this.settings.updateTheme(body);
  }
}
