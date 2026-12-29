import { test, expect } from "@playwright/test";
test("Desk workflow through the visible forms", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Librarian", { exact: true }).click();
  await page.getByRole("button", { name: "Add book" }).click();
  const dialog = page.getByRole("dialog");
  const title = "Library test " + Date.now();
  const prefix = "978" + String(Date.now()).slice(-9);
  const check =
    (10 -
      ([...prefix].reduce((v, n, i) => v + Number(n) * (i % 2 ? 3 : 1), 0) %
        10)) %
    10;
  for (const [name, text] of Object.entries({
    title,
    authors: "A, B",
    categories: "Education",
    publisher: "Test",
    isbn: prefix + check,
  })) {
    await dialog.locator("[name=" + name + "]").fill(text);
  }
  const submit = async (label = "Confirm") => {
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await expect(dialog).not.toBeVisible();
  };
  await submit();
  await page.locator("nav").getByText("Catalog").click();
  const book = page.locator(".shelf>button").filter({ hasText: title });
  await book.click();
  await dialog.getByRole("button", { name: "Check out" }).click();
  await dialog.locator("[name=readerId]").selectOption({ index: 1 });
  await submit("Check out");
  await page.locator("nav").getByText("Circulation").click();
  await page.getByPlaceholder("Search loans…").fill(title);
  await page.getByRole("button", { name: "Return", exact: true }).click();
  await submit();
  await expect(page.locator("tbody")).toContainText("Returned");
  await page.locator("nav").getByText("Catalog").click();
  await book.click();
  await dialog.getByRole("button", { name: "Archive" }).click();
  await submit();
  await expect(book).toHaveCount(0);
});
