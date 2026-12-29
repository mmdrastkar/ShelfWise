import { test, expect } from "@playwright/test";

for (const width of [320, 390, 1440]) {
  test(`Developer attribution is confined to the entrance at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 500 ? 812 : 980 });
    await page.goto("./");
    const footer = page.locator(".developer-credit");
    const mark = footer.locator("img");
    await expect(footer).toBeVisible();
    await mark.evaluate((image: HTMLImageElement) => image.decode());
    await expect(page.locator(".art .logo")).toHaveText("ShelfWise");
    for (const lang of ["en", "fa"]) {
      if (lang === "fa") await page.getByLabel("Language").click();
      for (const theme of ["light", "dark"]) {
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(page.locator("html")).toHaveAttribute(
          "dir",
          lang === "en" ? "ltr" : "rtl",
        );
        await expect(footer).toHaveText(
          lang === "en"
            ? "Built by Mohammad Rastkar · Kyden Studio"
            : "طراحی و توسعه: محمد رستکار | Kyden Studio",
        );
        const bounds = await mark.evaluate((img: HTMLImageElement) => {
          const box = img.getBoundingClientRect();
          const frame = img.parentElement!.getBoundingClientRect();
          return {
            ratio: box.width / box.height,
            centered:
              Math.abs(
                box.left + box.width / 2 - frame.left - frame.width / 2,
              ) < 1 &&
              Math.abs(
                box.top + box.height / 2 - frame.top - frame.height / 2,
              ) < 1,
            wordmark:
              box.top + 0.72 * box.height < frame.bottom &&
              box.left + 0.28 * box.width > frame.left &&
              box.right - 0.28 * box.width < frame.right,
            fits: document.documentElement.scrollWidth <= innerWidth,
          };
        });
        expect(bounds.ratio).toBeCloseTo(1.3, 2);
        expect(bounds.centered && bounds.wordmark && bounds.fits).toBeTruthy();
        if (
          process.env.CAPTURE &&
          width === 1440 &&
          lang === "en" &&
          theme === "light"
        )
          await page.screenshot({
            path: "../docs/sign-in.png",
            animations: "disabled",
          });
        if (
          process.env.CAPTURE &&
          width === 390 &&
          lang === "fa" &&
          theme === "dark"
        )
          await page.screenshot({
            path: "../.local/kyden-fa.png",
            fullPage: true,
            animations: "disabled",
          });
        await page.getByLabel("Theme").click();
      }
    }
    await page.getByLabel("Language").click();
    await page.getByRole("button", { name: "Admin", exact: true }).click();
    await expect(page.getByText("Current loans")).toBeVisible();
    await expect(
      page.locator(".developer-credit, img[src*='kyden']"),
    ).toHaveCount(0);
    await expect(page.locator("aside")).not.toContainText(/Kyden|Rastkar/);
  });
}
