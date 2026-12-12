import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { requireTenantId } from "../common/tenant.util";
import { planLimits } from "../billing/plan-limits";
import { BillingService } from "../billing/billing.service";

export type CategoryInput = {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  sortOrder?: number;
  isActive?: boolean;
};

export type ProductInput = {
  categoryId: string;
  name: string;
  slug: string;
  description?: string;
  hourlyPriceMinor?: number | null;
  weeklyPriceMinor?: number | null;
  seasonStart?: string | null;
  seasonEnd?: string | null;
  seasonPriceMinor?: number | null;
  dailyPriceMinor: number;
  weekendPriceMinor?: number;
  weekendPackageMinor?: number;
  depositMinor?: number;
  currency?: string;
  stockQty?: number;
  prepBufferDays?: number;
  cleanupBufferDays?: number;
  minRentalDays?: number;
  maxRentalDays?: number;
  heroImageUrl?: string;
  attributes?: Record<string, unknown>;
  isActive?: boolean;
};

export type UpsellInput = {
  name: string;
  slug: string;
  priceMinor: number;
  description?: string;
  categoryId?: string;
  currency?: string;
  stockQty?: number;
  imageUrl?: string;
  isActive?: boolean;
};

export type ProductListFilters = {
  q?: string;
  categoryId?: string;
  categorySlug?: string;
  /** Only staff callers pass this; the storefront never sees archived inventory. */
  includeInactive?: boolean;
};

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
  ) {}

  // ---------------------------------------------------------------- Categories

  listCategories(options: { includeInactive?: boolean } = {}, tenantId?: string) {
    const tid = requireTenantId(tenantId);
    return this.prisma.category.findMany({
      where: { tenantId: tid, isActive: options.includeInactive ? undefined : true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    });
  }

  async createCategory(data: CategoryInput) {
    const tenantId = requireTenantId();
    await this.assertUniqueCategorySlug(tenantId, data.slug);
    return this.prisma.category.create({ data: { tenantId, ...data } });
  }

  async updateCategory(id: string, data: Partial<CategoryInput>) {
    const tenantId = requireTenantId();
    await this.ensureCategory(tenantId, id);
    if (typeof data.slug === "string") {
      await this.assertUniqueCategorySlug(tenantId, data.slug, id);
    }
    return this.prisma.category.update({ where: { id }, data });
  }

  async reorderCategories(ids: string[]) {
    const tenantId = requireTenantId();
    const owned = await this.prisma.category.findMany({
      where: { tenantId, id: { in: ids } },
      select: { id: true },
    });
    if (owned.length !== ids.length) {
      throw new BadRequestException("One or more categories do not belong to this tenant");
    }
    await this.prisma.$transaction(
      ids.map((id, sortOrder) =>
        this.prisma.category.update({ where: { id }, data: { sortOrder } }),
      ),
    );
    return this.listCategories({ includeInactive: true });
  }

  async deleteCategory(id: string) {
    const tenantId = requireTenantId();
    await this.ensureCategory(tenantId, id);

    const productCount = await this.prisma.product.count({ where: { categoryId: id } });
    if (productCount > 0) {
      throw new ConflictException(
        `Move or delete the ${productCount} product(s) in this category first`,
      );
    }
    return this.prisma.category.delete({ where: { id } });
  }

  // ------------------------------------------------------------------ Products

  async listProducts(filters: ProductListFilters = {}, tenantId?: string) {
    const tid = requireTenantId(tenantId);

    const where: Prisma.ProductWhereInput = {
      tenantId: tid,
      isActive: filters.includeInactive ? undefined : true,
      categoryId: filters.categoryId,
      category: filters.categorySlug ? { slug: filters.categorySlug } : undefined,
    };

    if (filters.q?.trim()) {
      const q = filters.q.trim();
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    return this.prisma.product.findMany({
      where,
      include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
  }

  async getProduct(id: string) {
    const tenantId = requireTenantId();
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: this.productDetailInclude(),
    });
    if (!product) throw new NotFoundException("Product not found");
    return product;
  }

  async getProductBySlug(slug: string) {
    const tenantId = requireTenantId();
    const product = await this.prisma.product.findFirst({
      where: { slug, tenantId, isActive: true },
      include: this.productDetailInclude(),
    });
    if (!product) throw new NotFoundException("Product not found");
    return product;
  }

  private async storeCurrency(tenantId: string) {
    const store = await this.prisma.store.findFirst({
      where: { tenantId },
      orderBy: { createdAt: "asc" },
      select: { currency: true },
    });
    if (!store) throw new NotFoundException("Store not configured for this tenant");
    return store.currency;
  }

  async importRows(rows: ProductInput[]) {
    const tenantId = requireTenantId();
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId} FOR UPDATE`;
      const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
      const store = await tx.store.findFirstOrThrow({ where: { tenantId } });
      const categories = await tx.category.findMany({ where: { tenantId, isActive: true } });
      const count = await tx.product.count({ where: { tenantId, isActive: true } });
      const max = planLimits(tenant.plan).maxProducts;
      if (max !== null && count + rows.length > max)
        throw new BadRequestException("This import exceeds your published product limit");
      const slugs = new Set(rows.map((r) => r.slug));
      if (
        slugs.size !== rows.length ||
        (await tx.product.count({ where: { tenantId, slug: { in: [...slugs] } } }))
      ) {
        throw new ConflictException(
          "Product addresses must be unique, including existing inventory",
        );
      }
      return tx.product.createMany({
        data: rows.map((r, index) => {
          if (
            !categories.some((c) => c.id === r.categoryId) ||
            !r.name.trim() ||
            !/^[a-z0-9-]+$/.test(r.slug) ||
            !r.stockQty ||
            !r.dailyPriceMinor
          ) {
            throw new BadRequestException("Invalid product on CSV row " + (index + 2));
          }
          return {
            tenantId,
            categoryId: r.categoryId,
            name: r.name.trim(),
            slug: r.slug,
            stockQty: r.stockQty,
            dailyPriceMinor: r.dailyPriceMinor,
            currency: store.currency,
            description: r.description,
          };
        }),
      });
    });
  }

  async createProduct(data: ProductInput) {
    const tenantId = requireTenantId();
    // Plan ceilings are enforced here, where the row is actually created.
    if (data.isActive !== false) {
      await this.billing.assertWithinLimit("products", tenantId);
    }
    await this.ensureCategory(tenantId, data.categoryId);
    await this.assertUniqueProductSlug(tenantId, data.slug);

    const { attributes, ...rest } = data;
    return this.prisma.product.create({
      data: {
        ...rest,
        tenantId,
        currency: data.currency ?? (await this.storeCurrency(tenantId)),
        ...(attributes ? { attributes: attributes as Prisma.InputJsonObject } : {}),
      },
    });
  }

  async updateProduct(id: string, data: Partial<ProductInput>) {
    const tenantId = requireTenantId();
    const current = await this.getProduct(id);
    if (
      data.stockQty !== undefined &&
      data.stockQty < current.stockQty &&
      data.stockQty < (await this.prisma.productUnit.count({ where: { productId: id } }))
    ) {
      throw new ConflictException("Stock must cover all registered units");
    }
    if (!current.isActive && data.isActive)
      await this.billing.assertWithinLimit("products", tenantId);

    if (typeof data.categoryId === "string") {
      await this.ensureCategory(tenantId, data.categoryId);
    }
    if (typeof data.slug === "string") {
      await this.assertUniqueProductSlug(tenantId, data.slug, id);
    }

    const { attributes, ...rest } = data;
    return this.prisma.product.update({
      where: { id },
      data: {
        ...rest,
        ...(attributes ? { attributes: attributes as Prisma.InputJsonObject } : {}),
      },
    });
  }

  /** Copies a product and its images so a tenant can build a variant without retyping it. */
  async duplicateProduct(id: string) {
    const tenantId = requireTenantId();
    const source = await this.getProduct(id);

    const slug = await this.nextAvailableSlug(tenantId, source.slug);

    return this.prisma.product.create({
      data: {
        tenantId,
        categoryId: source.categoryId,
        name: `${source.name} (copy)`,
        slug,
        description: source.description,
        dailyPriceMinor: source.dailyPriceMinor,
        hourlyPriceMinor: source.hourlyPriceMinor,
        weeklyPriceMinor: source.weeklyPriceMinor,
        seasonPriceMinor: source.seasonPriceMinor,
        seasonStart: source.seasonStart,
        seasonEnd: source.seasonEnd,
        weekendPriceMinor: source.weekendPriceMinor,
        weekendPackageMinor: source.weekendPackageMinor,
        depositMinor: source.depositMinor,
        currency: source.currency,
        stockQty: source.stockQty,
        prepBufferDays: source.prepBufferDays,
        cleanupBufferDays: source.cleanupBufferDays,
        minRentalDays: source.minRentalDays,
        maxRentalDays: source.maxRentalDays,
        heroImageUrl: source.heroImageUrl,
        attributes: source.attributes as Prisma.InputJsonValue,
        // A copy starts unpublished so it cannot appear on the storefront half-edited.
        isActive: false,
        images: {
          create: source.images.map((image) => ({
            url: image.url,
            alt: image.alt,
            sortOrder: image.sortOrder,
          })),
        },
      },
      include: { images: true },
    });
  }

  /**
   * Products referenced by a booking are archived rather than deleted, because deleting one
   * would destroy the history of what a customer actually rented.
   */
  async deleteProduct(id: string) {
    await this.getProduct(id);

    const bookingItems = await this.prisma.bookingItem.count({ where: { productId: id } });
    if (bookingItems > 0) {
      return this.prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
    }

    return this.prisma.product.delete({ where: { id } });
  }

  // -------------------------------------------------------------------- Images

  async addImage(productId: string, data: { url: string; alt: string; sortOrder?: number }) {
    const product = await this.getProduct(productId);

    const image = await this.prisma.productImage.create({
      data: {
        productId,
        ...data,
        sortOrder: data.sortOrder ?? product.images.length,
      },
    });

    // The first image uploaded becomes the hero, so a product is never listed without art.
    if (!product.heroImageUrl) {
      await this.prisma.product.update({
        where: { id: productId },
        data: { heroImageUrl: image.url },
      });
    }

    return image;
  }

  async updateImage(
    productId: string,
    imageId: string,
    data: { alt?: string; sortOrder?: number },
  ) {
    await this.getProduct(productId);
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!image) throw new NotFoundException("Image not found");
    return this.prisma.productImage.update({ where: { id: imageId }, data });
  }

  async setPrimaryImage(productId: string, imageId: string) {
    await this.getProduct(productId);
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!image) throw new NotFoundException("Image not found");

    const others = await this.prisma.productImage.findMany({
      where: { productId, id: { not: imageId } },
      orderBy: { sortOrder: "asc" },
    });

    await this.prisma.$transaction([
      this.prisma.productImage.update({ where: { id: imageId }, data: { sortOrder: 0 } }),
      ...others.map((other, i) =>
        this.prisma.productImage.update({ where: { id: other.id }, data: { sortOrder: i + 1 } }),
      ),
      this.prisma.product.update({
        where: { id: productId },
        data: { heroImageUrl: image.url },
      }),
    ]);

    return this.getProduct(productId);
  }

  async deleteImage(productId: string, imageId: string) {
    const product = await this.getProduct(productId);
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!image) throw new NotFoundException("Image not found");

    await this.prisma.productImage.delete({ where: { id: imageId } });

    if (product.heroImageUrl === image.url) {
      const next = await this.prisma.productImage.findFirst({
        where: { productId },
        orderBy: { sortOrder: "asc" },
      });
      await this.prisma.product.update({
        where: { id: productId },
        data: { heroImageUrl: next?.url ?? null },
      });
    }

    return { ok: true };
  }

  // ------------------------------------------------------------------- Upsells

  listUpsells() {
    const tenantId = requireTenantId();
    return this.prisma.upsellProduct.findMany({
      where: { tenantId },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
  }

  async createUpsell(data: UpsellInput) {
    const tenantId = requireTenantId();
    const existing = await this.prisma.upsellProduct.findUnique({
      where: { tenantId_slug: { tenantId, slug: data.slug } },
    });
    if (existing) throw new ConflictException(`An upsell with slug ${data.slug} already exists`);
    return this.prisma.upsellProduct.create({
      data: { ...data, tenantId, currency: data.currency ?? (await this.storeCurrency(tenantId)) },
    });
  }

  async updateUpsell(id: string, data: Partial<UpsellInput>) {
    const tenantId = requireTenantId();
    const upsell = await this.prisma.upsellProduct.findFirst({ where: { id, tenantId } });
    if (!upsell) throw new NotFoundException("Upsell not found");
    return this.prisma.upsellProduct.update({ where: { id }, data });
  }

  async deleteUpsell(id: string) {
    const tenantId = requireTenantId();
    const upsell = await this.prisma.upsellProduct.findFirst({ where: { id, tenantId } });
    if (!upsell) throw new NotFoundException("Upsell not found");

    const used = await this.prisma.bookingUpsellItem.count({ where: { upsellProductId: id } });
    if (used > 0) {
      return this.prisma.upsellProduct.update({ where: { id }, data: { isActive: false } });
    }
    return this.prisma.upsellProduct.delete({ where: { id } });
  }

  async linkUpsell(productId: string, upsellProductId: string) {
    await this.getProduct(productId);
    const tenantId = requireTenantId();
    const upsell = await this.prisma.upsellProduct.findFirst({
      where: { id: upsellProductId, tenantId },
    });
    if (!upsell) throw new NotFoundException("Upsell not found");

    const count = await this.prisma.productUpsell.count({ where: { productId } });

    return this.prisma.productUpsell.upsert({
      where: { productId_upsellProductId: { productId, upsellProductId } },
      update: {},
      create: { productId, upsellProductId, sortOrder: count },
    });
  }

  async unlinkUpsell(productId: string, upsellProductId: string) {
    await this.getProduct(productId);
    await this.prisma.productUpsell.deleteMany({ where: { productId, upsellProductId } });
    return { ok: true };
  }

  // ----------------------------------------------------------------- Blackouts

  async listBlackouts(productId: string) {
    await this.getProduct(productId);
    return this.prisma.blackoutDate.findMany({
      where: { productId },
      orderBy: { startDate: "asc" },
    });
  }

  async createBlackout(
    productId: string,
    data: { startDate: string; endDate: string; reason?: string; unitId?: string },
  ) {
    await this.getProduct(productId);
    if (data.endDate < data.startDate) {
      throw new BadRequestException("endDate must be on or after startDate");
    }
    const tenantId = requireTenantId();
    const startDate = new Date(data.startDate),
      endDate = new Date(data.endDate);
    if (!Number.isFinite(+startDate) || !Number.isFinite(+endDate))
      throw new BadRequestException("Check the dates");
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenantId} FOR UPDATE`;
      if (
        data.unitId &&
        !(await tx.productUnit.findFirst({ where: { productId, id: data.unitId } }))
      )
        throw new NotFoundException("Unit not found");
      const booked = await tx.bookingItem.aggregate({
        where: {
          productId,
          booking: {
            tenantId,
            isDeleted: false,
            isTest: false,
            statusKey: { not: "cancelled" },
            startDate: { lte: endDate },
            endDate: { gte: startDate },
          },
        },
        _sum: { quantity: true },
      });
      if (booked._sum.quantity) {
        const product = await tx.product.findUniqueOrThrow({ where: { id: productId } });
        const occupied = await tx.blackoutDate.findMany({
          where: { productId, startDate: { lte: endDate }, endDate: { gte: startDate } },
          select: { unitId: true },
        });
        const unavailable = new Set([...occupied.map((b) => b.unitId), data.unitId]);
        if (
          !data.unitId ||
          unavailable.has(null) ||
          booked._sum.quantity + unavailable.size > product.stockQty ||
          (await tx.productUnit.findFirst({
            where: {
              id: data.unitId,
              booking: { startDate: { lte: endDate }, endDate: { gte: startDate } },
            },
          }))
        )
          throw new ConflictException("Move conflicting reservations before blocking these dates");
      }
      return tx.blackoutDate.create({
        data: { productId, unitId: data.unitId || null, startDate, endDate, reason: data.reason },
      });
    });
  }

  async deleteBlackout(productId: string, blackoutId: string) {
    await this.getProduct(productId);
    const blackout = await this.prisma.blackoutDate.findFirst({
      where: { id: blackoutId, productId },
    });
    if (!blackout) throw new NotFoundException("Blackout not found");
    return this.prisma.blackoutDate.delete({ where: { id: blackoutId } });
  }

  // ------------------------------------------------------------------ Internals

  private productDetailInclude() {
    return {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      blackouts: { orderBy: { startDate: "asc" } },
      upsells: { include: { upsellProduct: true }, orderBy: { sortOrder: "asc" } },
    } satisfies Prisma.ProductInclude;
  }

  private async ensureCategory(tenantId: string, id: string) {
    const cat = await this.prisma.category.findFirst({ where: { id, tenantId } });
    if (!cat) throw new NotFoundException("Category not found");
    return cat;
  }

  private async assertUniqueCategorySlug(tenantId: string, slug: string, exceptId?: string) {
    const existing = await this.prisma.category.findUnique({
      where: { tenantId_slug: { tenantId, slug } },
    });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`A category with slug ${slug} already exists`);
    }
  }

  private async assertUniqueProductSlug(tenantId: string, slug: string, exceptId?: string) {
    const existing = await this.prisma.product.findUnique({
      where: { tenantId_slug: { tenantId, slug } },
    });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`A product with slug ${slug} already exists`);
    }
  }

  private async nextAvailableSlug(tenantId: string, base: string): Promise<string> {
    for (let i = 2; i < 100; i += 1) {
      const candidate = `${base}-${i}`;
      const clash = await this.prisma.product.findUnique({
        where: { tenantId_slug: { tenantId, slug: candidate } },
      });
      if (!clash) return candidate;
    }
    return `${base}-${Date.now()}`;
  }
}
