import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PlanTier } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { requireTenantId } from "../common/tenant.util";
import { PLANS, planLimits, type PlanLimits } from "./plan-limits";
import { platformDomain } from "../common/platform";

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  listPlans() {
    return PLANS.map((plan) => ({
      tier: plan.tier,
      name: plan.name,
      priceMinor: plan.priceMinor,
      currency: plan.currency,
      maxProducts: plan.maxProducts,
      maxStaff: plan.maxStaff,
      customDomains: plan.customDomains,
      apiAccess: plan.apiAccess,
      applicationFeeBps: plan.applicationFeeBps,
    }));
  }

  async currentSubscription(tenantId?: string) {
    const tid = tenantId ?? requireTenantId();
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tid } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    return {
      plan: tenant.plan,
      limits: planLimits(tenant.plan),
      requestedPlan: tenant.requestedPlan,
      trialEndsAt: tenant.trialEndsAt,
      state:
        tenant.billingState === "trial" && tenant.trialEndsAt && tenant.trialEndsAt < new Date()
          ? "expired"
          : tenant.billingState,
      stripeCustomerId: tenant.stripeCustomerId,
      stripeSubscriptionId: tenant.stripeSubscriptionId,
      connectOnboarded: tenant.connectOnboarded,
      stripeConnectAccountId: tenant.stripeConnectAccountId,
      applicationFeeBps: tenant.applicationFeeBps,
    };
  }

  /** Current usage against the plan, for the settings screen and the upgrade prompts. */
  async planUsage(tenantId?: string) {
    const tid = tenantId ?? requireTenantId();
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tid } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    const limits = planLimits(tenant.plan);

    const [products, staff, domains] = await Promise.all([
      this.prisma.product.count({ where: { tenantId: tid, isActive: true } }),
      this.prisma.staffUser.count({ where: { tenantId: tid, isActive: true } }),
      this.prisma.customDomain.count({ where: { tenantId: tid } }),
    ]);

    return {
      plan: tenant.plan,
      limits: { ...limits, applicationFeeBps: tenant.applicationFeeBps },
      usage: { products, staff, domains },
      atProductLimit: limits.maxProducts !== null && products >= limits.maxProducts,
      atStaffLimit: limits.maxStaff !== null && staff >= limits.maxStaff,
    };
  }

  /**
   * Throws when the tenant is already at the plan ceiling for a resource.
   * Called by the routes that create products, staff, and domains.
   */
  async assertWithinLimit(resource: "products" | "staff" | "domains", tenantId?: string) {
    const tid = tenantId ?? requireTenantId();
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tid } });
    if (!tenant) throw new NotFoundException("Tenant not found");

    const limits = planLimits(tenant.plan);

    if (resource === "products" && limits.maxProducts !== null) {
      const count = await this.prisma.product.count({ where: { tenantId: tid, isActive: true } });
      if (count >= limits.maxProducts) {
        throw new ForbiddenException(
          `The ${limits.name} plan includes ${limits.maxProducts} published products. Upgrade to add more.`,
        );
      }
    }

    if (resource === "staff" && limits.maxStaff !== null) {
      const count = await this.prisma.staffUser.count({
        where: { tenantId: tid, isActive: true },
      });
      if (count >= limits.maxStaff) {
        throw new ForbiddenException(
          `The ${limits.name} plan includes ${limits.maxStaff} staff seats. Upgrade to add more.`,
        );
      }
    }

    if (resource === "domains" && !limits.customDomains) {
      throw new ForbiddenException(
        `Custom domains are available on Growth and Scale. The ${limits.name} plan uses a ${platformDomain()} subdomain.`,
      );
    }
  }

  async featureEnabled(feature: keyof PlanLimits, tenantId?: string): Promise<boolean> {
    const tid = tenantId ?? requireTenantId();
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tid } });
    if (!tenant) return false;
    return Boolean(planLimits(tenant.plan)[feature]);
  }

  // Offline checkout records intent. Entitlements change only on operator approval.
  async requestPlan(plan: PlanTier | null) {
    const tenantId = requireTenantId();
    const current = await this.currentSubscription();
    if (current.stripeSubscriptionId)
      throw new ForbiddenException("An existing subscription needs operator review");
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: { requestedPlan: plan === current.plan ? null : plan },
      select: { plan: true, requestedPlan: true },
    });
  }
}
