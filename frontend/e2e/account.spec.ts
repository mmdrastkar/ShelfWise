import { test, expect } from "@playwright/test";
test("Changing the password invalidates outstanding sessions", async ({
  page,
  request,
  playwright,
  baseURL,
}) => {
  const headers = { "X-ShelfWise": "1" };
  const email = "profile" + Date.now() + "@shelfwise.test";
  const password = crypto.randomUUID();
  const replacement = crypto.randomUUID();
  expect((await request.get("/api/health")).ok()).toBeTruthy();
  await request.post("/api/login", {
    headers,
    data: { email: "admin@shelfwise.test", demo: true },
  });
  const create = await request.post("/api/actions/user", {
    headers,
    data: {
      email,
      password,
      name: "New reader",
      phone: "555-1234",
      role: "Member",
    },
  });
  expect(create.status()).toBe(204);
  const other = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: headers,
  });
  expect(
    (await other.post("/api/login", { data: { email, password } })).ok(),
  ).toBeTruthy();
  await page.goto("/");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByText("Change password", { exact: true }).click();
  await page.getByLabel("Current password").fill(password);
  await page.getByLabel("New password").fill(replacement);
  await page
    .locator("dialog")
    .getByRole("button", { name: "Change password" })
    .click();
  await expect(
    page.getByText("Password changed. Sign in again."),
  ).toBeVisible();
  expect((await other.get("/api/library")).status()).toBe(401);
  expect(
    (
      await other.post("/api/login", { data: { email, password: replacement } })
    ).status(),
  ).toBe(204);
  const id = (await (await other.get("/api/library")).json()).me;
  expect(
    (
      await request.post("/api/actions/archive-user", { headers, data: { id } })
    ).ok(),
  ).toBeTruthy();
  await other.dispose();
});
