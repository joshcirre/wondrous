import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const tile = (page: Page, coord: string) => page.locator('[data-square="' + coord + '"]');
const table = (page: Page) => page.locator(".war-table");
const guards = (page: Page) => page.getByRole("group", { name: "Face and finish" });
const knight = (page: Page) => page.locator('[data-unit="1-knight"] .figurine');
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
    [390, 706],
    [440, 795],
    [480, 700],
    [600, 750],
    [640, 620],
    [568, 320],
    [640, 360],
];
test("each team has four distinct, transparent frames for every piece", async ({ page }) => {
    await page.goto("/");
    const sheets = await page.evaluate(async () => {
        const response = await fetch("/", { headers: { "X-Inertia": "true" } });
        const ids = Object.keys((await response.json()).props.catalog);
        const results = [];
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        for (const id of ids.flatMap((name) => [name, "red-" + name])) {
            const sheet = new Image();
            sheet.src = "/images/court/poses/" + id + ".webp";
            await sheet.decode();
            canvas.width = sheet.naturalWidth;
            const size = (canvas.height = sheet.naturalHeight);
            ctx.drawImage(sheet, 0, 0);
            const fingerprints = new Set<number>();
            let clearEdges = true;
            let filled = true;
            for (let frame = 0; frame < 4; frame++) {
                const pixels = ctx.getImageData(frame * size, 0, size, size).data;
                let hash = 0,
                    count = 0;
                for (let i = 0; i < size * size; i++) {
                    const alpha = pixels[i * 4 + 3];
                    if (!alpha) continue;
                    const x = i % size,
                        y = Math.floor(i / size);
                    if (x === 0 || x === size - 1 || y === 0 || y === size - 1) clearEdges = false;
                    if (alpha > 128) count++;
                    hash = (Math.imul(hash, 31) + alpha + i) | 0;
                }
                fingerprints.add(hash);
                if (count < size * size * 0.2) filled = false;
            }
            results.push({
                id,
                ratio: canvas.width / size,
                frames: fingerprints.size,
                clearEdges,
                filled,
            });
        }
        return results;
    });
    expect(sheets).toHaveLength(26);
    for (const sheet of sheets) {
        expect(sheet, sheet.id).toMatchObject({
            ratio: 4,
            frames: 4,
            clearEdges: true,
            filled: true,
        });
    }
});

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
test("a side block turns the actual piece and preserves the larger phone grid", async ({ page }) => {
    await page.setViewportSize({ width: 440, height: 795 });
    await page.goto("http://127.0.0.1:18123/");
    await ready(page, "move");
    await fitsScreen(page);
    const grid = page.locator(".fields");
    const board = (await grid.boundingBox())!;
    expect(board.width).toBeGreaterThan(396);
    expect(Math.abs(board.width - board.height)).toBeLessThan(2);
    expect(board.x).toBeGreaterThan(0);
    expect(board.x + board.width).toBeLessThan(440);
    const warden = page.locator('[data-unit="-1-warden"] .figurine');
    await expect(warden).toHaveAttribute("data-facing", "north");
    await tile(page, "E5").click();
    await ready(page, "attack");
    await expect(page.locator(".instruction")).toContainText("76% hit");
    await expect(page.locator(".order.undo")).toBeEnabled();
    expect(await grid.boundingBox()).toEqual(board);
    await tile(page, "D5").click();
    await ready(page, "end");
    await expect(warden).toHaveAttribute("data-facing", "east");
    await expect(page.locator(".instruction")).toContainText("They turned to face you");
    await expect(page.locator(".order.skill")).toHaveCount(0);
    expect(await grid.boundingBox()).toEqual(board);
    await fitsScreen(page);
    await page.reload();
    await ready(page, "end");
    await expect(warden).toHaveAttribute("data-facing", "east");
    await expect(tile(page, "D5")).toHaveAccessibleName(/130 HP, facing east/);
});
test("a hit builds guard and inspection shows current front and side odds", async ({ page }) => {
    await page.goto("/");
    await ready(page, "move");
    await tile(page, "E5").click();
    await ready(page, "attack");
    await tile(page, "D5").click();
    await ready(page, "end");
    await expect(page.locator(".instruction")).toContainText("Their front block is now 45%.");
    await tile(page, "D5").click();
    const inspection = page.getByRole("dialog");
    await expect(inspection).toContainText("Facing north");
    await expect(inspection).toContainText("45% front block · 22% side");
    await expect(inspection).toContainText("+5 front until next block");
});
test("an ally steps aside for movement and remains in place after undo", async ({ page }) => {
    await page.goto("/");
    await ready(page, "move");
    await tile(page, "B1").click();
    await expect(tile(page, "C1")).not.toHaveClass(/walk/);
    await expect(tile(page, "D1")).toHaveClass(/walk/);
    await tile(page, "D1").click();
    await expect(tile(page, "D1")).toHaveAccessibleName(/Arcanist/);
    await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
    await page.getByRole("button", { name: "Undo move" }).click();
    await ready(page, "move");
    await expect(tile(page, "B1")).toHaveAccessibleName(/Arcanist/);
    await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
});
test("two Footmen have separate movement, a single health bar and no special", async ({ page }) => {
    await page.goto("/");
    await ready(page, "move");
    const a = page.locator('[data-unit="1-footman-1"]');
    const b = page.locator('[data-unit="1-footman-2"]');
    await expect(a).toBeVisible();
    await expect(b).toBeVisible();
    await tile(page, "C1").click();
    await expect(table(page)).toHaveAttribute("data-selected", "1-footman-1");
    await expect(page.locator(".hero-cover")).toContainText("Footman");
    await expect(page.locator(".hero-sheet .gauge:only-child")).toHaveCount(1);
    await expect(page.locator(".hero-sheet .gauge")).toHaveAccessibleName("Health");
    await expect(page.locator(".order.skill")).toHaveCount(0);
    await fitsScreen(page);
    await page.locator(".hero-cover").click();
    await expect(page.getByRole("dialog")).toContainText("Basic attack");
    await expect(page.getByRole("dialog")).toContainText("No special");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await tile(page, "F1").click();
    await expect(table(page)).toHaveAttribute("data-selected", "1-footman-2");
    await page.keyboard.press("s");
    await ready(page, "move");
    if (process.env.WONDROUS_CAPTURE)
        await page.screenshot({ path: "output/playwright/footmen/piece-" + page.viewportSize()!.width + ".png" });
    await tile(page, "F3").click();
    await ready(page, "end");
    await expect(tile(page, "F3")).toHaveAccessibleName(/Footman/);
    await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
    await page.reload();
    await ready(page, "end");
    await expect(table(page)).toHaveAttribute("data-selected", "1-footman-2");
    await page.getByRole("button", { name: "Undo move" }).click();
    await ready(page, "move");
    await expect(tile(page, "F1")).toHaveAccessibleName(/Footman/);
    await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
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
    await expect(tile(page, "D5")).toContainText("100%");
    await tile(page, "D5").locator(".strike-mark").click();
    await ready(page, "end");
    await expect(page.locator(".instruction")).toContainText("20 damage");
    await expect(guards(page).getByRole("button")).toHaveCount(4);
    await expect(knight(page)).toHaveAttribute("data-facing", "north");
    await expect(page.locator(".finish-turn.go")).toBeEnabled();
    await page.getByTestId("end-turn").click();
    await expect(table(page)).toHaveAttribute("data-step", "wait");
    await expect(page.locator(".square.target,.square.walk")).toHaveCount(0);
    await ready(page, "attack");
    await expect(page.locator(".hero-cover")).toContainText("Ashen Ranger");
    await expect(page.locator('[data-unit="1-knight"]')).toHaveClass(/resting/);
    await tile(page, "E5").click();
    await ready(page, "move");
    await expect(page.locator(".square.walk").first()).toBeVisible();
    await expect(guards(page).getByRole("button")).toHaveCount(4);
    await guards(page).getByRole("button", { name: /Face right/ }).click();
    await ready(page, "move");
    await expect(page.locator('[data-unit="1-ranger"] .figurine')).toHaveAttribute("data-facing", "east");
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
    await expect(page.locator(".instruction")).toContainText("Rest 2 turns");
    await page.locator(".square.target").first().click();
    await ready(page, "end");
    await expect(guards(page)).toBeVisible();
    await expect(page.locator(".instruction")).toContainText("Arcane Lance!");
    await expect(page.locator(".order")).toHaveCount(0);
    await expect(page.getByRole("meter", { name: "Mana" })).toHaveAttribute("aria-valuenow", "45");
    await page.getByTestId("end-turn").click();
    await ready(page, "choose");
    await expect(page.locator(".square.selectable").first()).toBeVisible();
    await fitsScreen(page);
    const bounds = await page.locator(".fields").boundingBox();
    await page.locator(".square.selectable").first().click();
    await expect(page.locator(".hero-sheet")).toBeVisible();
    expect(await page.locator(".fields").boundingBox()).toEqual(bounds);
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
    await play("C5");
    await ready(page, "attack");
    await play("D5");
    await ready(page, "skill");
    await fitsScreen(page);
    await expect(page.locator(".instruction")).toContainText("Miss! Try Shield Bash");
    await expect(page.locator(".instruction")).toContainText("Rest 1 turn");
    await expect(guards(page)).toHaveCount(0);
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
    await expect(page.locator(".order.skill")).toHaveCount(0);
    await page.reload();
    await ready(page, "end");
    await expect(page.locator(".instruction")).toContainText("Shield Bash!");
    await expect(guards(page)).toBeVisible();
    for (const [width, height] of compactSizes) {
        await page.setViewportSize({ width, height });
        await fitsScreen(page);
        const buttons = await guards(page)
            .getByRole("button")
            .evaluateAll((items) =>
                items.map((item) => {
                    const r = item.getBoundingClientRect();
                    const parent = item.parentElement!.getBoundingClientRect();
                    return r.width >= 44 && r.height >= 44 && r.right <= parent.right + 0.5;
                }),
            );
        expect(buttons, width + "×" + height).toEqual([true, true, true, true]);
    }
    await page.setViewportSize(original);
    const commands: object[] = [];
    page.on("request", (r) => {
        if (r.method() === "POST" && r.url().endsWith("/actions")) commands.push(r.postDataJSON());
    });
    const right = guards(page).getByRole("button", { name: /Face right/ });
    if (isMobile) await right.tap();
    else await right.click();
    await ready(page, "move");
    expect(commands).toEqual([
        expect.objectContaining({ type: "end_turn", unit_id: "1-knight", facing: "east" }),
    ]);
    await expect(knight(page)).toHaveAttribute("data-facing", "east");
    await page.reload();
    await ready(page, "move");
    await expect(knight(page)).toHaveAttribute("data-facing", "east");
    await expect(page.locator(".hero-cover")).toContainText("Ashen Ranger");
    await expect(tile(page, "B6")).toHaveClass(/occupied/);
    // Stun changes the computer's answer. All later lessons must still be playable.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await play("E4");
    await ready(page, "attack");
    await play("G5");
    await ready(page, "skill");
    await play("G5");
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "move");
    await expect(page.locator(".hero-cover")).toContainText("Velvet Rogue");
    await expect(page.locator(".instruction")).toContainText("Sneak behind");
    await play("G4");
    await ready(page, "attack");
    await expect(tile(page, "G5")).toContainText("100%");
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
test("facing previews are local and the compass keeps the attack and undo available", async ({
    page,
    isMobile,
}) => {
    await page.goto("/");
    await ready(page, "move");
    await expect(knight(page)).toHaveAttribute("data-facing", "north");
    await expect(page.locator('[data-unit="-1-knight"] .figurine')).toHaveAttribute(
        "data-facing",
        "south",
    );
    await tile(page, "D4").click();
    await ready(page, "attack");
    await page.getByRole("button", { name: "Change facing" }).click();
    const dial = page.getByRole("dialog");
    const right = dial.getByRole("button", { name: /Face right/ });
    if (!isMobile) {
        await right.hover();
        await expect(dial.locator(".champion-pose")).toHaveAttribute("data-facing", "east");
        await expect(knight(page)).toHaveAttribute("data-facing", "north");
    }
    await right.click();
    await ready(page, "attack");
    await expect(knight(page)).toHaveAttribute("data-facing", "east");
    await expect(tile(page, "D5")).toHaveClass(/target/);
    await page.getByRole("button", { name: "Undo move" }).click();
    await ready(page, "move");
    await expect(knight(page)).toHaveAttribute("data-facing", "north");

    await tile(page, "B3").click();
    await ready(page, "end");
    await expect(guards(page)).toBeVisible();
    await expect(knight(page)).toHaveAttribute("data-facing", "west");
    await expect(page.getByRole("button", { name: "Undo move" })).toBeEnabled();
    const posts: string[] = [];
    page.on("request", (r) => {
        if (r.method() === "POST" && r.url().endsWith("/actions")) posts.push(r.postDataJSON().type);
    });
    if (!isMobile) {
        const positions = new Set<string>();
        for (const direction of ["north", "south", "west", "east"]) {
            const control = guards(page).getByRole("button", { name: new RegExp(direction) });
            await control.hover();
            await expect(knight(page)).toHaveAttribute("data-facing", direction);
            positions.add(await knight(page).evaluate((e) => getComputedStyle(e).objectPosition));
        }
        expect(positions.size).toBe(4);
        await page.mouse.move(1, 1);
        await expect(knight(page)).toHaveAttribute("data-facing", "west");
        await guards(page)
            .getByRole("button", { name: /Face left/ })
            .focus();
        await page.keyboard.press("Tab");
        await expect(knight(page)).toHaveAttribute("data-facing", "north");
        await page.keyboard.press("ArrowRight");
        await expect(guards(page).getByRole("button", { name: /Face right/ })).toBeFocused();
        await expect(knight(page)).toHaveAttribute("data-facing", "east");
    }
    expect(posts).toEqual([]);
    await page.getByTestId("end-turn").click();
    await ready(page, "attack");
    expect(posts).toEqual(["end_turn"]);
    await expect(knight(page)).toHaveAttribute("data-facing", "west");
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
