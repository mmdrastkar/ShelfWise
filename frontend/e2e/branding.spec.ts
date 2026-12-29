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
          "Built by Mohammad Rastkar · Kyden Studio",
        );
        await expect(footer).toHaveAttribute("lang", "en");
        await expect(footer).toHaveCSS("direction", "ltr");
        const bounds = await mark.evaluate((img: HTMLImageElement) => {
          const box = img.getBoundingClientRect();
          const frame = img.parentElement!.getBoundingClientRect();
          return {
            ratio: box.width / box.height,
            naturalRatio: img.naturalWidth / img.naturalHeight,
            bullOnly:
              img.src.endsWith("/kyden-bull.webp") &&
              box.top >= frame.top &&
              box.bottom <= frame.bottom + 1 &&
              box.left >= frame.left &&
              box.right <= frame.right,
            fits: document.documentElement.scrollWidth <= innerWidth,
          };
        });
        expect(bounds.naturalRatio).toBeCloseTo(31 / 18, 3);
        expect(bounds.ratio).toBeCloseTo(bounds.naturalRatio, 2);
        expect(bounds.bullOnly && bounds.fits).toBeTruthy();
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
