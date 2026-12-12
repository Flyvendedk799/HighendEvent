import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import { IsNumber, IsOptional, IsString, MinLength } from "class-validator";
import { Type } from "class-transformer";
import { DeliveryService } from "./delivery.service";

class DeliveryQuoteDto {
  @IsString() @MinLength(1) address!: string;
  @IsOptional() @IsString() zipCode?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() country?: string;
  @IsOptional() @Type(() => Number) @IsNumber() latitude?: number;
  @IsOptional() @Type(() => Number) @IsNumber() longitude?: number;
}

@Controller("delivery")
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Post("locate")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles("staff")
  locate(@Body() body: DeliveryQuoteDto) {
    return this.delivery.resolveCoords(body);
  }

  @Post("quote")
  quote(@Body() body: DeliveryQuoteDto) {
    return this.delivery.quote(body);
  }
}
