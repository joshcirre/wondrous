import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Keep these concurrent accounts on a separate disposable server. Sign-in limits stay enabled.
test.use({
    baseURL: async ({ browserName }, use) => {
        await use(browserName === "webkit" ? "http://127.0.0.1:18122" : "http://127.0.0.1:18123");
    },
});

const key = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
async function login(page: Page, name: string) {
    await page.goto("/login");
    await page.locator("[name=username]").fill(name);
    await page.locator("[name=password]").fill("wondrous-demo");
    await key(page, "Sign in").click();
    await expect(key(page, "Find match")).toBeVisible();
}
async function accessible(page: Page) {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
async function capture(page: Page, name: string) {
    if (!process.env.WONDROUS_CAPTURE) return;
    await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
    });
    await page.screenshot({
        path: "output/playwright/lesson-lab/" + name + ".png",
        animations: "disabled",
        fullPage: true,
    });
}
async function resign(page: Page) {
    await key(page, "Game menu").click();
    await key(page, "Resign match").click();
    await dialog(page).getByRole("button", { name: "Resign match" }).click();
}

test("profile uses the current roster and recruits exactly the selected specialist", async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 706 });
    await login(page, "mira");
    await accessible(page);
    await key(page, "Navigation").click();
    await expect(page.locator(".player-navigation img")).toHaveCount(7);
    await capture(page, "navigation");
    await accessible(page);
    await expect
        .poll(() =>
            page
                .locator(".player-navigation img")
                .evaluateAll((images) => images.every((i) => (i as HTMLImageElement).naturalWidth > 0)),
        )
        .toBe(true);
    await page.getByRole("link", { name: "Profile", exact: true }).click();
    const portraits = page.locator(".portrait-grid img");
    await expect(portraits).toHaveCount(12);
    await capture(page, "new-profile");
    await accessible(page);
    for (const img of await portraits.all()) {
        await expect(img).toHaveAttribute("src", /\/images\/court\/heroes\/.*\.webp/);
    }
    await key(page, "Choose Frost Weaver avatar").click();
    await expect(page.locator(".commander-preview")).toContainText("Frost Weaver");
    await key(page, "Save profile").click();
    await expect(page.locator(".arena-profile img")).toHaveAttribute("src", /frostweaver\.webp/);
    await page.reload();
    await expect(key(page, "Choose Frost Weaver avatar")).toHaveAttribute("aria-pressed", "true");
    await page.goto("/collection");
    await capture(page, "warband");
    await accessible(page);
    await page.locator(".roster button").filter({ hasText: "Frost Weaver" }).click();
    await key(page, "Recruit for 100 crowns").click();
    await expect(dialog(page)).toContainText("Frost Weaver joined your warband!");
    await key(page, "Prefer in casual draft").click();
    await expect(page.locator(".preference-slots img")).toHaveAttribute("src", /frostweaver/);
    await page.reload();
    await expect(page.locator(".rank-sign")).toContainText("50 crowns");
    await expect(page.locator(".preference-slots img")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.goto("/guide");
    await key(page, "Footmen").click();
    await expect(page.locator(".book-preview")).toContainText("Footman");
    await expect(page.locator(".book-preview")).not.toContainText("mana");
    await expect(page.locator(".champion-book .skill-note")).toContainText("No special");
    await capture(page, "footman-guide");
    await accessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("a single search follows the player, handles a decline and starts a scored match only on mutual acceptance", async ({
    browser,
    page,
    baseURL,
}) => {
    test.setTimeout(120000);
    const mobile = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 706 },
        isMobile: true,
        hasTouch: true,
    });
    const phone = await mobile.newPage();
    const errors: string[] = [];
    let signals = 0;
    for (const p of [page, phone]) {
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("websocket", (socket) =>
            socket.on("framereceived", ({ payload }) => {
                if (
                    String(payload).includes("private-queue.") &&
                    String(payload).includes("queue.changed")
                )
                    signals++;
            }),
        );
    }
    try {
        await login(page, "mira");
        await login(phone, "orin");
        await key(page, "Find match").click();
        await expect(key(page, "Cancel search")).toBeVisible();
        await page.reload();
        await expect(key(page, "Cancel search")).toBeVisible();
        await key(phone, "Find match").tap();
        await expect(dialog(page)).toContainText("Match found!");
        await key(page, "Accept match").focus();
        await page.keyboard.press("Tab");
        await expect(key(page, "Decline")).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await expect(key(page, "Accept match")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(dialog(page)).toContainText("You’re ready");
        await key(phone, "Decline").tap();
        await expect(page.getByText(/kept your place/)).toBeVisible();
        await key(page, "Cancel search").click();
        for (const p of [page, phone]) {
            await key(p, "Ranked").click();
            await expect(p.locator(".pool-description")).toContainText("1000 Elo");
            await capture(p, p === phone ? "ranked-lobby-mobile" : "ranked-lobby");
            await key(p, "Find match").click();
            if (p === page) {
                await expect(page.getByText("Finding a match")).toBeVisible();
                await page.locator(".arena-profile").click();
                await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
            }
        }
        for (const p of [page, phone]) await expect(dialog(p)).toContainText("Ranked duel");
        await capture(phone, "ranked-ready");
        await accessible(phone);
        await Promise.all([key(page, "Accept match").click(), key(phone, "Accept match").tap()]);
        for (const p of [page, phone]) {
            await expect(p.locator(".prepare-sheet")).toBeVisible({ timeout: 10000 });
            await expect(p.locator(".live-clock")).toHaveText(/0:[0-4][0-9]/);
            await expect(p.locator(".picks button")).toHaveCount(3);
            await expect(p.locator(".lineup .soldier-slot")).toHaveCount(0);
        }
        expect(page.url()).toEqual(phone.url());
        const url = page.url();
        const picks = await page.locator(".picks strong").allTextContents();
        const first =
            (await page.locator(".prepare-intro h1").innerText()) === "Pick a champion" ? page : phone;
        const second = first === page ? phone : page;
        await expect(first.locator(".prepare-intro")).toContainText("Pick 1 of 6");
        await capture(phone, "ranked-draft");
        await first.locator(".picks button").first().click();
        await first.locator(".pick-foot button").click();
        await expect(second.locator(".prepare-intro h1")).toHaveText("Pick a champion");
        await second.context().setOffline(true);
        await second.context().setOffline(false);
        await second.goto("/");
        await second.getByRole("link", { name: "Resume match" }).click();
        await expect(second).toHaveURL(url);
        await expect(second.locator(".prepare-intro h1")).toHaveText("Pick a champion");
        await key(second, "Game menu").click();
        await expect(dialog(second)).toContainText("Win +16 · Lose −16");
        await key(second, "Resign match").click();
        await expect(dialog(second)).toContainText("lose 16 Elo");
        await dialog(second).getByRole("button", { name: "Resign match" }).click();
        await expect(second.locator(".duel-reward")).toContainText("984 Elo · -16");
        await expect(first.locator(".duel-reward")).toContainText("1016 Elo · +16");
        await key(second, "Rematch").click();
        await expect(second.locator(".play-again")).toContainText("Waiting for your opponent");
        await expect(first.locator(".play-again")).toContainText("wants a rematch");
        await expect(first.locator(".fields")).toHaveCount(0);
        await capture(first, "rematch");
        await capture(phone, "ranked-finish");
        await key(second, "Cancel search").click();
        await expect(key(first, "Rematch")).toBeVisible();
        await key(second, "Rematch").click();
        await key(first, "Accept rematch").click();
        await expect(second.locator(".prepare-intro h1")).toHaveText("Pick a champion");
        await expect(first.locator(".prepare-intro h1")).toContainText("is picking");
        expect(first.url()).toEqual(second.url());
        expect(first.url()).not.toEqual(url);
        await expect(page.locator(".picks strong")).toHaveText(picks);
        await resign(second);
        await expect(second.locator(".result-sheet")).toBeVisible();
        await expect(second.locator(".duel-reward")).toHaveCount(0);
        await phone.goto("/rankings");
        await capture(phone, "standings");
        await accessible(phone);
        await expect(phone.locator(".ladder li")).toHaveCount(2);
        await expect(phone.locator(".ladder li").first()).toContainText("1016 Elo");
        if (process.env.WONDROUS_TEST_BROADCAST === "reverb") expect(signals).toBeGreaterThan(0);
        expect(errors).toEqual([]);
    } finally {
        await mobile.close();
    }
});

test("a timed duel survives a lost connection without extra moves or a new turn clock", async ({
    page,
    browser,
    baseURL,
}) => {
    test.setTimeout(130000);
    const mobile = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 706 },
        isMobile: true,
        hasTouch: true,
    });
    const phone = await mobile.newPage();
    const both = [page, phone];
    const board = (p: Page) => p.locator('.war-table[data-busy="false"]');
    const square = (p: Page, at: string) => p.locator('[data-square="' + at + '"]');
    async function state(p: Page) {
        const reply = await p.request.get(p.url() + "/state");
        expect(reply.status()).toBe(200);
        return (await reply.json()).game;
    }
    try {
        await Promise.all([login(page, "lark"), login(phone, "finch")]);
        await Promise.all(both.map((p) => key(p, "Find match").click()));
        for (const p of both) await expect(dialog(p)).toContainText("Casual duel");
        await Promise.all(both.map((p) => key(p, "Accept match").click()));
        for (const p of both) await expect(p.locator(".prepare-sheet")).toBeVisible();
        const first =
            (await page.locator(".prepare-intro h1").innerText()) === "Pick a champion" ? page : phone;
        const second = first === page ? phone : page;
        for (let i = 0; i < 8; i++) {
            const p = i % 2 ? second : first;
            await expect(p.locator(".prepare-intro h1")).toHaveText("Pick a champion");
            await p.locator(".picks button").first().click();
            await p.locator(".pick-foot button").click();
        }
        for (const p of both) {
            await expect(board(p)).toHaveAttribute("data-step", "deploy");
            await expect(p.locator(".live-clock")).toHaveText(/1:[0-3]\d/);
            await expect(p.locator(".piece.enemy")).toHaveCount(0);
        }
        await capture(phone, "timed-deploy");
        for (const p of both) await p.getByTestId("end-turn").click();
        await expect(board(first)).toHaveAttribute("data-step", "choose");
        await expect(board(second)).toHaveAttribute("data-step", "wait");
        await capture(phone, "timed-game");
        for (const [width, height] of [
            [320, 568],
            [360, 640],
            [390, 706],
            [390, 844],
            [844, 390],
        ]) {
            await phone.setViewportSize({ width, height });
            await phone.evaluate(() => document.fonts.ready);
            const dims = await phone.evaluate(() => {
                const clock = document.querySelector(".live-clock")!.getBoundingClientRect();
                const board = document.querySelector(".fields")!.getBoundingClientRect();
                return {
                    over: document.documentElement.scrollWidth - innerWidth,
                    clipped: board.bottom - innerHeight,
                    overlap:
                        clock.bottom > board.top &&
                        clock.left < board.right &&
                        clock.right > board.left,
                };
            });
            expect(dims, width + "×" + height).toMatchObject({ over: 0, overlap: false });
            expect(dims.clipped).toBeLessThanOrEqual(1);
        }
        await phone.setViewportSize({ width: 390, height: 706 });
        // The phone may have either seat. Pass the first turn if necessary.
        if (first === phone) {
            await phone.getByTestId("end-turn").click();
            await dialog(phone).getByRole("button", { name: "End turn" }).click();
            await expect(board(page)).toHaveAttribute("data-step", "choose");
        }
        const before = await state(page);
        await phone.context().setOffline(true);
        await expect(phone.getByRole("alert")).toContainText("Reconnecting");
        const initial = first === page ? "D2" : "D7";
        const destination = first === page ? "D3" : "D6";
        await expect(square(page, initial)).toHaveAccessibleName(/Footman/);
        await square(page, initial).click();
        await expect(page.locator(".order.skill, .hero-sheet .mana")).toHaveCount(0);
        await page.locator(".order.move").click();
        await square(page, destination).click();
        await expect(board(page).locator(".square.current")).toHaveAttribute(
            "data-square",
            destination,
        );
        const after = await state(page);
        expect(after.version).toBe(before.version + 1);
        expect(after.turn_due_at).toBe(before.turn_due_at);
        await phone.context().setOffline(false);
        await expect(phone.getByRole("alert")).toHaveCount(0);
        await expect(square(phone, destination)).toHaveClass(/occupied/);
        await expect(square(phone, initial)).not.toHaveClass(/occupied/);
        const caughtUp = await state(phone);
        expect(caughtUp.version).toBe(after.version);
        expect(caughtUp.turn_due_at).toBe(before.turn_due_at);
        await resign(page);
        await expect(phone.locator(".result-sheet")).toBeVisible();
        await expect(phone.locator(".duel-reward")).toHaveCount(0);
    } finally {
        await mobile.close();
    }
});

test("waiting for a human lets you play a puzzle and keeps an unfinished practice game", async ({
    page,
    browser,
    baseURL,
}) => {
    test.setTimeout(85000);
    const rival = await browser.newPage({ baseURL });
    try {
        await Promise.all([login(page, "ash"), login(rival, "brook")]);
        await page.setViewportSize({ width: 390, height: 706 });
        await key(page, "Find match").click();
        await page.getByRole("link", { name: "Try a puzzle while you wait" }).click();
        await expect(page.locator(".study-panel")).toBeVisible();
        await expect(key(page, "Cancel search")).toBeVisible();
        await page.locator('[data-square="D5"]').click();
        await key(page, "Next puzzle").click();
        await key(page, "Face right (east) and end turn").click();
        await key(page, "Next puzzle").click();
        await page.getByRole("link", { name: "Lobby", exact: true }).click();
        await expect(page.getByRole("heading", { name: "Finding a match" })).toBeVisible();
        await capture(page, "mobile-search");
        const practice = key(page, "Play the computer while you wait");
        await expect(practice).toBeVisible({ timeout: 38000 });
        await practice.click();
        await expect(page.locator(".prepare-sheet")).toBeVisible();
        const solo = page.url();
        const offers = await page.locator(".picks strong").allTextContents();
        await key(page, "Game menu").click();
        await expect(dialog(page)).toContainText("Cancel search");
        await key(rival, "Find match").click();
        await expect(page.locator(".ready-check")).toContainText("Casual duel");
        await expect(key(page, "Accept match")).toBeVisible();
        await key(page, "Accept match").click({ trial: true, timeout: 5000 });
        await key(page, "Accept match").press("Enter");
        await expect(page.locator(".ready-check")).toContainText("You’re ready");
        await key(rival, "Accept match").click();
        await expect(rival.locator(".prepare-sheet")).toBeVisible();
        await expect(page).toHaveURL(rival.url(), { timeout: 10000 });
        expect(page.url()).not.toEqual(solo);
        await resign(page);
        await page.locator(".result-sheet").getByRole("link", { name: "Back to lobby" }).click();
        await page.getByRole("link", { name: "Resume practice" }).click();
        await expect(page).toHaveURL(solo);
        await expect(page.locator(".picks strong")).toHaveText(offers);
        await expect(page.locator(".live-clock")).toHaveCount(0);
    } finally {
        await rival.close();
    }
});
