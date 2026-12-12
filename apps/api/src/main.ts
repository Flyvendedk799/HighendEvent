import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import { AppModule } from "./app.module";

async function bootstrap() {
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.JWT_SECRET || process.env.JWT_SECRET === "dev-secret-change-me")
  ) {
    throw new Error("Set a private JWT_SECRET before starting the production API");
  }
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const id = randomUUID(),
      start = Date.now();
    res.setHeader("x-request-id", id);
    res.once("finish", () => {
      const duration = Date.now() - start;
      if (res.statusCode >= 500 || duration > 2000) {
        console.warn(
          JSON.stringify({
            event: "http_request",
            id,
            method: req.method,
            route: req.route?.path,
            status: res.statusCode,
            duration,
          }),
        );
      }
    });
    next();
  });
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(",") ?? true,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`alarent API listening on http://localhost:${port}`);
}

bootstrap();
