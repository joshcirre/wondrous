import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const tile = (page: Page, coord: string) => page.locator('[data-square="' + coord + '"]');
const table = (page: Page) => page.locator(".war-table");
async function ready(page: Page, step: string) {
    await expect(table(page)).toHaveAttribute("data-step", step);
    await expect(table(page)).toHaveAttribute("data-busy", "false");
}
async function fitsScreen(page: Page) {
    await page.evaluate(() => document.fonts.ready);
    const info = await page.evaluate(() => {
        const grid = document.querySelector(".fields")!.getBoundingClientRect();
        const footer = document.querySelector(".finish-turn")!.getBoundingClientRect();
        const portrait = document.querySelector(".hero-cover")?.getBoundingClientRect();
        const role = document.querySelector(".hero-title p")?.getBoundingClientRect();
        const bars = document.querySelector(".hero-sheet .resources")?.getBoundingClientRect();
        return {
            width: document.documentElement.scrollWidth - innerWidth,
            footer: Math.ceil(footer.bottom + scrollY - innerHeight),
            gap: portrait ? Math.max(portrait.top - grid.bottom, portrait.left - grid.right) : Infinity,
            overlap: role && bars ? Math.ceil(role.bottom - bars.top) : 0,
            target: Math.min(grid.height, grid.width) / 8,
        };
    });
    expect(info.width).toBeLessThanOrEqual(0);
    expect(info.footer).toBeLessThanOrEqual(0);
    expect(info.gap).toBeGreaterThanOrEqual(0);
    expect(info.overlap).toBeLessThanOrEqual(0);
    expect(info.target).toBeGreaterThanOrEqual(24);
}
const compactSizes = [
    [320, 568],
    [360, 640],
    [480, 700],
    [600, 750],
    [640, 620],
    [568, 320],
    [640, 360],
];
test("the board and primary action are visible at phone, tablet and desktop sizes", async ({
    page,
}) => {
    await page.goto("/");
    await ready(page, "move");
    for (const [width, height] of [
        [1366, 768],
        [1280, 720],
        [1440, 900],
        [1024, 768],
        [768, 1024],
        [820, 1180],
        [390, 844],
        [412, 915],
        [375, 667],
        [360, 740],
        ...compactSizes,
        [844, 390],
        [667, 375],
    ]) {
        await test.step(width + " × " + height, async () => {
            await page.setViewportSize({ width, height });
            await fitsScreen(page);
        });
    }
});
test("play directly from the glade through all four guided turns", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await ready(page, "move");
    await expect(page.locator(".square")).toHaveCount(64);
    await expect(page.locator(".hero-cover")).toContainText("Dawn Knight");
    await expect(tile(page, "D4")).toHaveClass(/recommended/);
    await expect(page.locator(".order.skill")).toHaveCount(0);
    await tile(page, "D4").click();
    await ready(page, "attack");
    await expect(page.locator(".instruction")).toContainText("Attack Iron Warden");
    await page.getByRole("button", { name: "Undo move" }).click();
    await ready(page, "move");
    await tile(page, "D4").click();
    await ready(page, "attack");
    await tile(page, "D5").locator(".strike-mark").click();
    await ready(page, "end");
    await expect(page.locator(".instruction")).toContainText("20 damage");
    await expect(page.locator(".finish-turn.go")).toBeEnabled();
    await page.getByTestId("end-turn").click();
    await expect(table(page)).toHaveAttribute("data-step", "wait");
    await expect(page.locator(".square.target,.square.walk")).toHaveCount(0);
    await ready(page, "attack");
    await expect(page.locator(".hero-cover")).toContainText("Ashen Ranger");
    await expect(page.locator('[data-unit="1-knight"]')).toHaveClass(/resting/);
    await tile(page, "E5").click();
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".instruction")).toContainText("Sneak behind");
    await tile(page, "G4").click();
    await ready(page, "attack");
    await tile(page, "G5").click();
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".hero-cover")).toContainText("Violet Arcanist");
    await page.locator(".recommended").click();
    await ready(page, "skill");
    await expect(page.locator(".instruction")).toContainText("Arcane Lance");
    await page.locator(".square.target").first().click();
    await ready(page, "end");
    await expect(page.locator(".order.attack small")).toHaveText("Skipped");
    await expect(page.locator(".order.skill small")).toHaveText("Used");
    await expect(page.getByRole("meter", { name: "Mana" })).toHaveAttribute("aria-valuenow", "45");
    await page.getByTestId("end-turn").click();
    await ready(page, "choose");
    await expect(page.locator(".square.selectable").first()).toBeVisible();
    expect(errors).toEqual([]);
});
test("a genuine miss offers a paid special on the same piece, including on touch", async ({
    page,
    isMobile,
}) => {
    await page.goto("http://127.0.0.1:18122/");
    const play = async (coord: string) =>
        isMobile ? tile(page, coord).tap() : tile(page, coord).click();
    await ready(page, "move");
    await play("D4");
    await ready(page, "attack");
    await play("D5");
    await ready(page, "skill");
    await fitsScreen(page);
    await expect(page.locator(".instruction")).toContainText("Miss! Try Shield Bash");
    await expect(page.locator(".order.attack .miss-mark")).toBeVisible();
    await expect(page.locator(".order.attack")).toBeDisabled();
    await expect(page.locator(".order.skill")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Undo move" })).toHaveCount(0);
    const original = page.viewportSize()!;
    for (const [width, height] of compactSizes) {
        await test.step("special at " + width + " × " + height, async () => {
            await page.setViewportSize({ width, height });
            await fitsScreen(page);
        });
    }
    await page.setViewportSize(original);
    await play("D5");
    await ready(page, "end");
    await fitsScreen(page);
    await expect(page.locator(".instruction")).toContainText("13 damage · Stunned for one turn");
    await expect(page.getByRole("meter", { name: "Mana" })).toHaveAttribute("aria-valuenow", "30");
    await expect(page.locator('[data-unit="-1-warden"] .stun')).toBeVisible();
    await expect(page.locator(".order.skill")).toBeDisabled();
    await page.reload();
    await ready(page, "end");
    await expect(page.locator(".order.attack small")).toHaveText("Missed");
    await expect(page.locator(".order.skill small")).toHaveText("Used");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".hero-cover")).toContainText("Ashen Ranger");
    await expect(tile(page, "B6")).toHaveClass(/occupied/);
    // Stun changes the computer's answer. All later lessons must still be playable.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".recommended").click();
    await ready(page, "attack");
    await play("D5");
    await ready(page, "skill");
    await play("D5");
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".hero-cover")).toContainText("Velvet Rogue");
    await expect(page.locator(".instruction")).toContainText("Sneak behind");
    await play("G4");
    await ready(page, "attack");
    await play("G5");
    await ready(page, "skill");
    await expect(page.locator(".instruction")).toContainText("Backstab");
    await play("G5");
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".hero-cover")).toContainText("Violet Arcanist");
    await page.locator(".recommended").click();
    await ready(page, "skill");
    await expect(page.locator(".instruction")).toContainText("Arcane Lance");
    await play("B6");
    await ready(page, "end");
});
test("keyboard, inspection, settings and early handoff", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await ready(page, "move");
    await tile(page, "D4").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tile(page, "C4")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await ready(page, "attack");
    await expect(tile(page, "D5")).toBeFocused();
    await page.keyboard.press("z");
    await ready(page, "move");
    await page.keyboard.press("e");
    await expect(page.getByRole("dialog", { name: "End turn early?" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.locator(".hero-cover").click();
    await expect(page.getByRole("dialog")).toContainText("Shield Bash");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Game menu" }).click();
    await page.getByRole("switch", { name: "Coordinates" }).click();
    await page.keyboard.press("Escape");
    await page.reload();
    await ready(page, "move");
    await expect(page.locator(".axes b")).toHaveCount(8);
    await page.getByRole("button", { name: "How to play" }).click();
    await page.getByText("More tactics and controls").click();
    await page.getByRole("button", { name: "Back to the board" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("the opening and its control panels have accessible names and contrast", async ({ page }) => {
    await page.goto("/");
    await ready(page, "move");
    for (const opener of [
        "",
        ".hero-cover",
        '[aria-label="How to play"]',
        '[aria-label="Game menu"]',
    ]) {
        if (opener) await page.locator(opener).click();
        const result = await new AxeBuilder({ page }).analyze();
        expect(result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
        if (opener) await page.keyboard.press("Escape");
    }
});

// Deliberately force a late-game position without depending on a 60-turn script.
// The other journey tests exercise real commands and real legal options.
test("an enforced solo pass waits for a menu to close, then posts exactly once", async ({ page }) => {
    await page.clock.install();
    const actions: string[] = [];
    let restore: unknown;
    await page.route("**/practice/state", async (route) => {
        const response = await route.fetch();
        const data = await response.json();
        const board = data.game;
        restore = structuredClone(data);
        board.version = board.options.version = 2;
        board.state.turn_number = 21;
        board.lesson = null;
        board.state.events = [];
        for (const unit of board.state.units) {
            if (unit.owner_id !== board.state.host_id) continue;
            unit.recovery = 1;
            board.options.units[unit.id] = {
                can_activate: false,
                moves: [],
                attack: [],
                facing: [],
                skill: { usable: false, targets: [] },
            };
        }
        await route.fulfill({ response, json: data });
    });
    await page.route("**/practice/actions", async (route) => {
        actions.push(route.request().postDataJSON().type);
        const data = restore as {
            game: {
                version: number;
                options: { version: number };
                state: { events: unknown[]; turn_number: number };
            };
        };
        data.game.version = data.game.options.version = 3;
        data.game.state.turn_number = 23;
        data.game.state.events = [];
        await route.fulfill({ json: data });
    });
    await page.goto("/");
    await ready(page, "end");
    await expect(page.locator(".instruction")).toContainText("No one can act");
    await page.getByRole("button", { name: "Game menu" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.clock.fastForward(3000);
    expect(actions).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.clock.fastForward(2100);
    await ready(page, "move");
    await page.clock.fastForward(3000);
    expect(actions).toEqual(["end_turn"]);
});

test("a connection loss keeps the position, recovers, and never retries a command", async ({
    page,
}) => {
    let attempts = 0;
    const assets: string[] = [];
    page.on("request", (r) => {
        if (r.resourceType() === "script") assets.push(r.url());
    });
    await page.route("**/practice/actions", async (route) => {
        if (++attempts === 1) await route.abort("connectionreset");
        else await route.continue();
    });
    await page.goto("/");
    await ready(page, "move");
    await tile(page, "D4").click();
    await expect(page.getByRole("alert")).toContainText("Connection interrupted");
    await ready(page, "move");
    await expect(tile(page, "D3")).toHaveClass(/current/);
    await page.getByRole("button", { name: "Dismiss error" }).click();
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await tile(page, "D4").click();
    await ready(page, "attack");
    expect(attempts).toBe(2);
    expect(assets.filter((path) => /\/(Battlefield|echo)-/.test(path))).toEqual([]);
});
