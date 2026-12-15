// Reduced motion: the note's sheet slides up only for readers who haven't asked for less motion.
import { expect, test, type Page } from "@playwright/test";

// at 640 pixels or less the note is a sheet at the bottom of the screen, and it slides up
test.use({ viewport: { width: 400, height: 800 } });

const motion = (page: Page) =>
  page.getByRole("dialog").evaluate((el) => {
    const s = getComputedStyle(el);
    return { animation: s.animationName, transition: s.transitionDuration };
  });

test("reduced motion turns off the note's slide", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("read/?c=MATT.6&v=9");
  const word = page.getByRole("group", { name: "Matthew 6:9", exact: true }).locator("button.w").nth(5);
  await word.click();
  await expect(page.getByRole("dialog")).toHaveClass(/\bsheet\b/);
  expect(await motion(page)).toEqual({ animation: "none", transition: "0s" });
  // a reader who hasn't asked for less motion sees it slide
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await word.click();
  expect((await motion(page)).animation).toBe("note-rise");
});
