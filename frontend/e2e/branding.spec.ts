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
    const transparent = await mark.evaluate((image: HTMLImageElement) => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let clear = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) clear++;
        if (data[i + 3] > 32 && data[i] < 115) return false;
      }
      const fraction = clear / (canvas.width * canvas.height);
      return fraction > 0.35 && fraction < 0.75;
    });
    expect(transparent).toBe(true);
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
        const color = await footer.evaluate((el) => getComputedStyle(el).color);
        for (const [name, url] of [
          ["Mohammad Rastkar", "https://github.com/mmdrastkar"],
          ["Kyden Studio", "https://www.instagram.com/kydenstudio/"],
        ]) {
          const link = footer.getByRole("link", { name, exact: true });
          await expect(link).toHaveAttribute("href", url);
          await expect(link).toHaveAttribute("target", "_blank");
          await expect(link).toHaveAttribute("rel", "noopener noreferrer");
          await expect(link).toHaveCSS("color", color);
        }
        await expect(mark).toHaveCSS("filter", "none");
        await expect(mark).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        const bounds = await mark.evaluate((img: HTMLImageElement) => {
          const box = img.getBoundingClientRect();
          const frame = img.parentElement!.getBoundingClientRect();
          return {
            ratio: box.width / box.height,
            naturalRatio: img.naturalWidth / img.naturalHeight,
            bullOnly:
              img.src.endsWith("/kyden.png") &&
              box.top >= frame.top &&
              box.bottom <= frame.bottom + 1 &&
              box.left >= frame.left &&
              box.right <= frame.right,
            fits: document.documentElement.scrollWidth <= innerWidth,
          };
        });
        expect(bounds.naturalRatio).toBeCloseTo(1748 / 899, 3);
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
