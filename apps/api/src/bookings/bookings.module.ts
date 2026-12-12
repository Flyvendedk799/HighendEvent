import { QuotesController } from "./quotes.controller";
import { RentalDeskController } from "./rental-desk.controller";
import { Module } from "@nestjs/common";
import { BookingsController } from "./bookings.controller";
import { BookingsService } from "./bookings.service";
import { AuthModule } from "../auth/auth.module";

@Module({
  imports: [AuthModule],
  controllers: [QuotesController, BookingsController, RentalDeskController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
