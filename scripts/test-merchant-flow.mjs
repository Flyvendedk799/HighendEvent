// Integration test against a disposable local API and database only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = new URL(process.env.TEST_API_URL || "http://127.0.0.1:4000");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
if (process.env.ALARENT_TEST_DB !== "1")
  throw new Error("Set ALARENT_TEST_DB=1 for a disposable database");
async function call(path, { body, method, token, slug, preview, status } = {}) {
  const response = await fetch(new URL(path, base), {
    method: method || (body ? "POST" : "GET"),
    body: body && JSON.stringify(body),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(slug ? { "x-tenant-slug": slug } : {}),
      ...(preview ? { "x-store-preview": preview } : {}),
    },
  });
  const result = await response.json();
  assert(
    status ? response.status === status : response.ok,
    path + " " + response.status + " " + (result.message || ""),
  );
  return result;
}
async function shop() {
  const slug = "hire-" + randomUUID().slice(0, 8);
  const email = "Owner@" + slug + ".example.com";
  const password = randomUUID();
  const { accessToken: token } = await call("/onboarding", {
    body: {
      slug,
      tenantName: slug,
      storeName: slug,
      ownerName: "Owner",
      ownerEmail: email,
      ownerPassword: password,
      currency: "DKK",
      country: "DK",
    },
  });
  await call("/auth/login", {
    body: { email: email.toLowerCase(), password, tenantSlug: slug, role: "staff" },
  });
  return { slug, token };
}
const a = await shop(),
  b = await shop();
await call("/storefront/bootstrap", { slug: a.slug, status: 404 });
const preview = (await call("/store/preview", a)).token;
await call("/storefront/bootstrap", { slug: b.slug, preview, status: 404 });
assert((await call("/storefront/bootstrap", { slug: a.slug, preview })).store.preview);
await call("/store", { ...a, method: "PATCH", body: { visibility: "LIVE" }, status: 400 });
const [category] = await call("/catalog/categories", a);
const row = {
  name: "Tripod",
  slug: "tripod",
  categoryId: category.id,
  stockQty: 1,
  dailyPriceMinor: 2500,
};
await call("/catalog/import", { ...a, body: { rows: [row, row] }, status: 409 });
assert.equal((await call("/catalog/products", a)).length, 0);
await call("/catalog/import", { ...b, body: { rows: [row] }, status: 400 });
await call("/catalog/import", { ...a, body: { rows: [row] } });
const [p] = await call("/catalog/products", a);
assert.equal(p.currency, "DKK");
await call("/store", { ...a, method: "PATCH", body: { visibility: "LIVE" } });
await call("/storefront/bootstrap", { slug: a.slug });
await call("/store", { slug: a.slug, token: b.token, status: 403 });
await call("/billing/subscription", {
  ...a,
  body: { plan: "GROWTH", tenantId: "other" },
  status: 400,
});
await call("/billing/subscription", { ...a, body: { plan: "GROWTH" } });
const subscription = await call("/billing/subscription", a);
assert.equal(subscription.requestedPlan, "GROWTH");
assert.equal(subscription.plan, "STARTER");
assert.equal(subscription.state, "trial");
assert.equal((await call("/billing/connect/status", a)).stripeConfigured, false);
await call("/webhooks/stripe", { body: {}, status: 404 });
const order = {
  customerName: "Test",
  email: "test@example.com",
  phone: "12345678",
  address: "Test 1",
  city: "Aarhus",
  zipCode: "8000",
  startDate: "2030-01-02",
  endDate: "2030-01-02",
  items: [{ productId: p.id, quantity: 1 }],
};
await call("/catalog/import", { ...a, body: { rows: [{ ...row, name: "Stand", slug: "stand" }] } });
const second = (await call("/catalog/products", a)).find((item) => item.id !== p.id);
const productIds = [p.id, second.id];
const design = {
  theme: "coast",
  font: "Verdana",
  accent: "#00656c",
  links: [],
  sections: [{ kind: "bundle", title: "Studio", body: "", productIds }],
};
await call("/store/design", { ...a, method: "PATCH", body: { design, publish: false } });
assert.equal((await call("/storefront/bootstrap", { slug: a.slug })).store.design, null);
assert.deepEqual(
  (await call("/storefront/bootstrap", { slug: a.slug, preview })).store.design,
  design,
);
await call("/store/design", { ...a, method: "PATCH", body: { design, publish: true } });
assert.deepEqual((await call("/storefront/bootstrap", { slug: a.slug })).store.design, design);
const sessionId = randomUUID();
const bundle = { sessionId, productIds, startDate: order.startDate, endDate: order.endDate };
await call("/cart/bundle", {
  slug: a.slug,
  preview,
  body: { ...bundle, productIds: [p.id, "missing"] },
  status: 404,
});
await call("/cart/bundle", { slug: a.slug, preview, body: bundle });
await call("/store", { ...a, method: "PATCH", body: { agreement: "Handle with care" } });
const { items, startDate, endDate, ...contact } = order;
const checkout = {
  ...contact,
  sessionId,
  deliveryType: "PICKUP",
  successUrl: "http://localhost/confirmation",
  cancelUrl: "http://localhost/cart",
};
await call("/checkout/session", { slug: a.slug, preview, body: checkout, status: 400 });
const test = await call("/checkout/session", {
  slug: a.slug,
  preview,
  body: { ...checkout, signedName: "Test", signedTerms: "Handle with care" },
});
assert(test.stub);
const testDoc = await call("/desk/documents/" + test.bookingId, a);
assert(testDoc.isTest);
assert.equal(testDoc.billingEvents.length, 0);
assert.equal(testDoc.items.length, 2);
const attempts = await Promise.allSettled(
  [1, 2].map(() => call("/bookings/manual", { ...a, body: order })),
);
const ok = attempts.filter((x) => x.status === "fulfilled");
assert.equal(ok.length, 1, JSON.stringify(attempts.map((x) => String(x.reason))));
assert.match(String(attempts.find((x) => x.status === "rejected").reason), /409/);
const booking = ok[0].value;
const doc = "/desk/documents/" + booking.id;
await call(doc, { ...b, status: 404 });
const ticket = await call("/quotes/" + booking.id + "/issue", { ...a, body: {} });
await call("/quotes/review", { slug: a.slug, body: ticket });
await call("/quotes/accept", { slug: a.slug, body: { ...ticket, name: "Jamie" } });
await call("/quotes/accept", { slug: a.slug, body: { ...ticket, name: "Jamie" }, status: 404 });
assert.equal((await call(doc, a)).signedName, "Jamie");
assert.equal((await call("/desk/dispatch?day=" + order.startDate, a)).length, 1);
const entry = { kind: "payment", amountMinor: 2500, reference: "receipt-1" };
await call(doc, { ...a, body: entry });
await call(doc, { ...a, body: entry, status: 409 });
assert.equal((await call(doc, a)).remainingMinor, 0);
await call(doc, { ...a, body: { kind: "credit", amountMinor: 500, reference: "CN-1" } });
await call(doc, { ...a, body: { kind: "refund", amountMinor: 500, reference: "refund-1" } });
assert.equal((await call(doc, a)).remainingMinor, 0);
const unit = await call("/desk/assets", { ...a, body: { productId: p.id, serial: "001" } });
await call("/desk/assets/" + unit.id, { ...b, body: { bookingId: booking.id }, status: 404 });
await call("/desk/assets/" + unit.id, { ...a, body: { bookingId: booking.id } });
await call("/desk/assets/" + unit.id, { ...a, body: {} });
const block = "/catalog/products/" + p.id + "/blackouts";
await call(block, {
  ...a,
  body: { unitId: unit.id, startDate: order.startDate, endDate: order.endDate },
  status: 409,
});
await call(block, {
  ...a,
  body: { unitId: unit.id, startDate: "2030-02-01", endDate: "2030-02-01" },
});
await call("/bookings/manual", {
  ...a,
  body: { ...order, startDate: "2030-02-01", endDate: "2030-02-01" },
  status: 409,
});
await call("/catalog/products/" + p.id, { ...a, method: "PATCH", body: { depositMinor: 1000 } });
const hire = await call("/bookings/manual", {
  ...a,
  body: { ...order, startDate: "2030-03-01", endDate: "2030-03-01" },
});
const invoice = "/desk/documents/" + hire.id;
assert.equal(hire.remainingMinor, 3500);
await call(invoice, { ...a, body: { kind: "payment", amountMinor: 3500, reference: "receipt-2" } });
for (const statusKey of ["out_for_delivery", "returned_damaged"]) {
  await call("/bookings/" + hire.id + "/status", { ...a, method: "PATCH", body: { statusKey } });
}
await call("/bookings/" + hire.id + "/return", {
  ...a, method: "PATCH", body: { damageFeeMinor: 250 },
});
await call(invoice, {
  ...a, body: { kind: "release_deposit", amountMinor: 750, reference: "deposit-2" },
});
const returned = await call(invoice, a);
assert.equal(returned.statusKey, "deposit_refunded");
assert.equal(returned.remainingMinor, 0);
assert.equal(returned.refundedMinor, 750);
await call("/store", { ...a, method: "PATCH", body: { visibility: "MAINTENANCE" } });
await call("/catalog/products", { slug: a.slug, status: 404 });
console.log(
  "Passed signup, tenant isolation, publication, CSV rollback, offline plans, concurrent booking, quotes, preview checkout, packages, journal, asset and downtime checks",
);
