import { expect, test } from "@playwright/test";

test("a new merchant can publish a rental and receive a pickup booking", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300_000);
  const apex = new URL(baseURL!);
  test.skip(!apex.hostname.endsWith(".localhost"), "Creates a store on the local test platform");
  apex.hostname = "localhost";
  const slug = `hire-${Date.now()}`;
  const shop = new URL(apex);
  shop.hostname = `${slug}.localhost`;

  await page.goto(new URL("/signup", apex).href);
  await page.getByLabel("Business name").fill(slug);
  await page.getByLabel("Your name").fill("Alex Owner");
  await page.getByLabel("Work email").fill(`Owner@${slug}.example.com`);
  await page.getByLabel("Password").fill("local-hire-test");
  await page.getByRole("button", { name: "Create my store" }).click();
  await expect(page).toHaveURL(/admin\/go-live/);
  await expect(page.getByRole("link", { name: /Preview hire-/ })).toHaveAttribute(
    "href",
    shop.origin,
  );
  await page.getByRole("link", { name: /^Publish something to rent/ }).click();
  await expect(page.getByText(/Amounts in DKK/)).toBeVisible();
  await page.locator('input[name="name"]').fill("Studio tripod");
  await page.locator('input[name="dailyPrice"]').fill("125");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByText("Product created", { exact: true })).toBeVisible();
  const preview = page.getByRole("link", { name: /View this product/ });
  await expect(preview).toHaveAttribute("href", `${shop.origin}/product/studio-tripod`);
  await preview.click();
  await page.waitForURL(`${shop.origin}/product/studio-tripod`, { waitUntil: "load" });
  await expect(page.getByRole("heading", { name: "Studio tripod" })).toBeVisible();
  const days = page.locator('button[aria-label$=" available"]:enabled');
  await expect(async () => {
    if ((await days.first().getAttribute("aria-pressed")) !== "true") await days.first().click();
    await expect(days.first()).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await days.first().click();
  await page.getByRole("button", { name: /add to cart/i }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await page.locator('a[href="/checkout"]').first().click();
  await expect(page.getByText("Payments not connected yet")).toBeVisible();
  for (const [name, value] of Object.entries({
    customerName: "Jo Renter",
    email: "renter@example.com",
    phone: "12345678",
    address: "Testvej 1",
    zipCode: "8000",
    city: "Aarhus",
  })) {
    await page.locator(`input[name="${name}"]`).fill(value);
  }
  await page.locator('form button[type="submit"]').last().click();
  await expect(page).toHaveURL(/confirmation.*stub=1/);
  await page.goto(new URL("/admin/bookings", apex).href);
  await expect(page.getByText("Jo Renter").first()).toBeVisible();
  await page.goto(new URL("/admin/go-live", apex).href);
  await page.getByRole("link", { name: /^Connect Stripe/ }).click();
  await expect(page.getByRole("tab", { name: "Payments" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.goto(new URL("/admin/settings?tab=domains", apex).href);
  await expect(page.getByRole("tab", { name: "Domains" })).toHaveAttribute("aria-selected", "true");
});
