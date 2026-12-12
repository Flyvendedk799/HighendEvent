import { tenantStorage } from "../tenant/tenant.context";
import { StoreSettingsService } from "./store-settings.service";

describe("go-live requirements", () => {
  const tenantId = "shop";
  const productCount = jest.fn();
  const location = jest.fn();
  const delivery = jest.fn();
  const service = new StoreSettingsService({
    tenant: { findUnique: async () => ({ slug: "hire", connectOnboarded: true }) },
    store: { findFirst: async () => ({ name: "Hire", supportEmail: "owner@example.com" }) },
    category: { count: async () => 1 },
    product: { count: productCount },
    productImage: { count: async () => 0 },
    location: { findFirst: location },
    deliverySetting: { findFirst: delivery },
    customDomain: { findMany: async () => [] },
  } as never);
  const checklist = () => tenantStorage.run({ tenantId }, () => service.goLiveChecklist());

  beforeEach(() => {
    productCount.mockResolvedValue(1);
    location.mockResolvedValue(null);
    delivery.mockResolvedValue(null);
  });

  it("allows pickup without a delivery origin or optional customization", async () => {
    const result = await checklist();
    expect(result.readyToLaunch).toBe(true);
    expect(result.completed).toBeLessThan(result.total);
  });

  it("requires a stocked, priced product in an active category belonging to this shop", async () => {
    productCount.mockResolvedValue(0);
    expect((await checklist()).readyToLaunch).toBe(false);
    expect(productCount).toHaveBeenCalledWith({
      where: {
        tenantId,
        isActive: true,
        stockQty: { gt: 0 },
        dailyPriceMinor: { gt: 0 },
        category: { tenantId, isActive: true },
      },
    });
  });

  it("requires coordinates when delivery is enabled and accepts zero longitude", async () => {
    delivery.mockResolvedValue({ isActive: true });
    location.mockResolvedValue({ latitude: 51, longitude: null });
    expect((await checklist()).readyToLaunch).toBe(false);
    location.mockResolvedValue({ latitude: 51, longitude: 0 });
    expect((await checklist()).readyToLaunch).toBe(true);
  });
});
