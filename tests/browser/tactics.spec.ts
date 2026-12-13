import { expect, test, type Page } from "@playwright/test";

const tile = (page: Page, at: string) => page.locator('[data-square="' + at + '"]');
const key = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function fits(page: Page) {
    const dims = await page.evaluate(async () => {
        await document.fonts.ready;
        const fields = document.querySelector(".fields")!.getBoundingClientRect();
        const panel = document.querySelector(".study-panel")!.getBoundingClientRect();
        const smallest = Math.min(
            ...[...document.querySelectorAll(".study-panel button")].map(
                (button) => button.getBoundingClientRect().height,
            ),
        );
        return {
            over: document.documentElement.scrollWidth - innerWidth,
            smallest,
            clipped: Math.max(panel.bottom, fields.bottom) - innerHeight,
            overlapped: panel.top < fields.bottom && panel.left < fields.right,
        };
    });
    expect(dims.over).toBeLessThanOrEqual(0);
    expect(dims.smallest).toBeGreaterThanOrEqual(44);
    expect(dims.overlapped).toBeFalsy();
    expect(dims.clipped).toBeLessThanOrEqual(1);
}

async function capture(page: Page, label: string) {
    if (!process.env.WONDROUS_CAPTURE) return;
    await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    await page.screenshot({ path: "output/playwright/lesson-lab/" + label + ".png", fullPage: true });
}

test("puzzles reuse legal board controls, let players try again and never write a match", async ({
    page,
}) => {
    const errors: string[] = [];
    const writes: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (request) => {
        if (request.method() === "POST") writes.push(request.url());
    });
    await page.setViewportSize({ width: 390, height: 706 });
    await page.goto("/tactics");
    await expect(page.locator(".square.walk")).toHaveCount(3);
    await fits(page);
    await tile(page, "D6").click();
    await expect(page.getByRole("dialog")).toContainText("Iron Warden");
    await key(page, "Close").click();
    await key(page, "Hint").click();
    await expect(page.locator(".study-panel")).toContainText("Cleric");
    await tile(page, "C6").click();
    await expect(key(page, "Try again")).toBeEnabled();
    await expect(page.locator(".study-panel")).toContainText("76%");
    await key(page, "Try again").click();
    await tile(page, "D5").click();
    await expect(key(page, "Next puzzle")).toBeEnabled();
    await expect(page.locator('[data-unit="2-warden"]')).toHaveCount(0);
    await expect(page.locator(".study-panel")).toContainText("Certain hit!");
    await key(page, "Next puzzle").click();
    await capture(page, "exercise-facing");
    await fits(page);
    await key(page, "Face left (west) and end turn").click();
    await key(page, "Try again").click();
    await key(page, "Face right (east) and end turn").click();
    await expect(page.locator(".study-panel")).toContainText("Guard held!");
    await key(page, "Next puzzle").click();
    await key(page, "Watch turn 19").click();
    await expect(key(page, "Try that turn")).toBeEnabled();
    await expect(page.locator('[data-unit="2-warden"] .figurine')).toHaveAttribute(
        "data-facing",
        "east",
    );
    await key(page, "Try that turn").click();
    await tile(page, "C5").click();
    await expect(page.locator(".study-panel")).toContainText("Perfect Backstab!");
    await key(page, "Next puzzle").click();
    await capture(page, "exercise-ice");
    await tile(page, "E5").click();
    await key(page, "Try again").click();
    await tile(page, "C3").click();
    await key(page, "Next puzzle").click();
    await expect(page.locator(".study-panel")).toContainText("Experimental spell");
    await capture(page, "exercise-swap");
    await tile(page, "F6").click();
    await key(page, "Try again").click();
    await tile(page, "D5").click();
    await expect(key(page, "Reset")).toBeEnabled();
    await expect(tile(page, "D5")).toHaveAccessibleName(/Frost Weaver.*32 HP/);
    await expect(tile(page, "G5")).toHaveAccessibleName(/Iron Warden.*44 HP/);
    await capture(page, "exercise-rescue");
    await key(page, "Next puzzle").click();
    await expect(page.locator(".study-panel")).toContainText("Hold the line");
    await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
    await expect(tile(page, "E3")).toHaveAccessibleName(/Footman/);
    await capture(page, "footmen");
    await tile(page, "C2").click();
    await expect(key(page, "Try again")).toBeEnabled();
    await expect(page.locator('[data-unit="1-ranger"]')).toHaveCount(0);
    await key(page, "Try again").click();
    await tile(page, "D2").click();
    await expect(key(page, "Reset")).toBeEnabled();
    await expect(page.locator(".study-panel")).toContainText("Ranger safe!");
    await expect(tile(page, "D1")).toHaveAccessibleName(/Ranger.*24 HP/);
    await fits(page);
    expect(writes).toEqual([]);
    expect(errors).toEqual([]);
});

test("puzzle controls fit short phones, desktop and landscape", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/tactics");
    for (const [width, height] of [
        [320, 568],
        [360, 640],
        [390, 706],
        [390, 844],
        [768, 1024],
        [1366, 768],
        [844, 390],
    ]) {
        await page.setViewportSize({ width, height });
        for (let i = 1; i <= 6; i++) {
            await test.step(width + "×" + height + " puzzle " + i, async () => {
                await key(page, "Puzzle " + i).click();
                await fits(page);
                await key(page, "Hint").click();
                await fits(page);
            });
        }
    }
    await key(page, "Puzzle 1").click();
    await tile(page, "D5").focus();
    await page.keyboard.press("Enter");
    await expect(key(page, "Next puzzle")).toBeEnabled();
});

test("review the exact losing move on a private board, then return to the unchanged result", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 706 });
    await page.goto("/login");
    await page.locator("[name=username]").fill("casey");
    await page.locator("[name=password]").fill("wondrous-demo");
    await key(page, "Sign in").click();
    await key(page, "My matches").click();
    await page.getByRole("link", { name: /Warden practice/ }).click();
    const actions: string[] = [];
    page.on("request", (req) => {
        if (req.method() === "POST" && req.url().endsWith("/actions")) actions.push(req.url());
    });
    await expect(page.locator(".result-sheet h1")).toHaveText("Defeat");
    await key(page, "Try that turn").click();
    await expect(page.locator(".study-panel h1")).toHaveText("Save your Warden");
    await fits(page);
    await key(page, "Watch turn 2").click();
    await expect(page.locator(".study-panel")).toContainText("defeated your Warden");
    await key(page, "Try that turn").click();
    await capture(page, "saved-lesson");
    await key(page, "Face right (east) and end turn").click();
    await expect(page.locator(".study-panel")).toContainText("Guard held!");
    await key(page, "Reset").click();
    await key(page, "Face up (north) and end turn").click();
    await expect(page.locator(".study-panel")).toContainText("Exposed");
    await key(page, "Try again").click();
    await key(page, "Match result").click();
    await expect(page.locator(".result-sheet h1")).toHaveText("Defeat");
    expect(actions).toEqual([]);
});
