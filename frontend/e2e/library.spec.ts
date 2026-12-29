import { test, expect } from "@playwright/test";
const headers = { "X-ShelfWise": "1" };
test("Guests cannot read library data", async ({ request }) => {
  expect((await request.get("/api/library")).status()).toBe(401);
  expect(
    (
      await request.post("/api/login", {
        data: { email: "admin@shelfwise.test", demo: true },
      })
    ).status(),
  ).toBe(403);
});
test("Admin overview, search, reports and Excel download", async ({ page }) => {
  await page.goto("/");
  if (process.env.CAPTURE)
    await page.screenshot({ path: "../docs/sign-in.png" });
  await page.getByText("Admin", { exact: true }).click();
  await expect(page.getByText("Current loans")).toBeVisible();
  if (process.env.CAPTURE)
    await page.screenshot({ path: "../docs/overview.png", fullPage: true });
  await page.locator("nav").getByText("Catalog").click();
  await page.getByPlaceholder("Search title, author, ISBN…").fill("Herbert");
  await expect(page.locator(".shelf>button")).toHaveCount(1);
  await page.locator(".shelf>button").click();
  await expect(page.locator("dialog")).toContainText("9780441172719");
  await page.keyboard.press("Escape");
  await page.getByText("Reports", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Excel").click();
  expect((await download).suggestedFilename()).toBe("ShelfWise.xlsx");
});
test("Member privacy, language and theme at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByText("Member", { exact: true }).click();
  await expect(page.getByText("Picked for you")).toBeVisible();
  await page.getByLabel("Language").click();
  await page.getByLabel("Theme").click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  if (process.env.CAPTURE)
    await page.screenshot({
      path: "../docs/mobile-fa.png",
      animations: "disabled",
    });
  const state = await (await page.request.get("/api/library")).json();
  expect(state.people).toHaveLength(1);
  expect(state.audit).toHaveLength(0);
  expect(
    state.loans.every((l: { readerId: number }) => l.readerId === state.me),
  ).toBeTruthy();
  for (const action of ["book", "issue", "return", "user", "paid"])
    expect(
      (
        await page.request.post("/api/actions/" + action, {
          headers,
          data: { id: 1 },
        })
      ).status(),
    ).toBe(403);
});
test("Librarian cannot create admins and competing checkouts cannot double lend", async ({
  request,
}) => {
  const post = (action: string, data: object) =>
    request.post("/api/actions/" + action, { headers, data });
  expect(
    (
      await request.post("/api/login", {
        headers,
        data: { email: "desk@shelfwise.test", demo: true },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await post("user", { role: "Admin" })).status()).toBe(403);
  const title = "Concurrency " + Date.now();
  expect(
    (
      await post("book", {
        title,
        isbn: "9780131103627",
        authors: "Test",
        categories: "Test",
        publisher: "Test",
        copies: 1,
      })
    ).status(),
  ).toBe(204);
  const state = async () => (await request.get("/api/library")).json();
  const data = await state();
  const id = data.books.find((b: { title: string }) => b.title === title).id;
  const readers = data.people.filter(
    (p: { role: string }) => p.role === "Member",
  );
  const responses = await Promise.all(
    [0, 1].map((i) => post("issue", { id, readerId: readers[i].id })),
  );
  expect(responses.filter((r) => r.ok())).toHaveLength(1);
  const loan = (await state()).loans.find(
    (l: { bookId: number }) => l.bookId === id,
  );
  expect((await post("archive-book", { id })).status()).toBe(400);
  expect((await post("renew", { id: loan.id })).ok()).toBeTruthy();
  expect((await post("renew", { id: loan.id })).status()).toBe(400);
  expect((await post("return", { id: loan.id })).ok()).toBeTruthy();
  expect((await post("return", { id: loan.id })).status()).toBe(400);
  expect((await post("archive-book", { id })).ok()).toBeTruthy();
});
