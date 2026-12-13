import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page, step: string) =>
    expect(page.locator('.war-table[data-busy="false"]')).toHaveAttribute("data-step", step, {
        timeout: 10000,
    });
const key = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tile = (page: Page, at: string) => page.locator('[data-square="' + at + '"]');
async function signIn(page: Page, name: string) {
    await page.goto("/login");
    await page.locator('[name="username"]').fill(name);
    await page.locator('[name="password"]').fill("wondrous-demo");
    await key(page, "Sign in").click();
    await expect(page.locator(".play-menu")).toBeVisible();
}
async function capture(page: Page, name: string) {
    if (process.env.WONDROUS_CAPTURE) {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
            path: "output/playwright/online-" + name + ".png",
            fullPage: true,
        });
    }
}
async function resign(page: Page, practice = false) {
    const label = practice ? "End practice" : "Resign match";
    await key(page, "Game menu").click();
    await key(page, label).click();
    await page.getByRole("dialog").getByRole("button", { name: label }).click();
    await expect(page.locator(".result-sheet")).toBeVisible();
}

// A random draft sometimes gives the moving piece an ally-targeted spell.
// In that case change its facing mid-turn and deliberately skip the spell.
async function finishRight(page: Page, direction: "east" | "west") {
    const table = page.locator(".war-table");
    await expect(table).toHaveAttribute("data-busy", "false");
    const actorId = await table.getAttribute("data-selected");
    expect(actorId).toBeTruthy();
    const button = "Face right (" + direction + ")";
    if (await page.locator(".guard-choices").isVisible()) {
        await key(page, button + " and end turn").click();
    } else {
        await key(page, "Change facing").click();
        await key(page, button).click();
        await expect(page.locator('[data-unit="' + actorId + '"] .figurine')).toHaveAttribute(
            "data-facing",
            "east",
        );
        await page.getByTestId("end-turn").click();
        await page.getByRole("dialog").getByRole("button", { name: "End turn" }).click();
    }
    return '[data-unit="' + actorId + '"] .figurine';
}

test("two players can join by invitation, draft, arrange hidden teams and exchange turns", async ({
    browser,
    page,
    baseURL,
}) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    let privateUpdates = 0;
    page.on("websocket", (socket) =>
        socket.on("framereceived", ({ payload }) => {
            if (
                String(payload).includes('"event":"game.updated"') &&
                String(payload).includes("private-game.")
            )
                privateUpdates++;
        }),
    );
    const second = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        baseURL,
    });
    const rival = await second.newPage();
    const late = await browser.newPage({ baseURL });
    for (const p of [page, rival, late]) p.on("pageerror", (e) => errors.push(e.message));
    try {
        await signIn(page, "rowan");
        await key(page, "Play a friend").click();
        await key(page, "Create invitation").click();
        await expect(page.locator(".invite-pin")).toHaveText(/^[A-Z0-9]{6}$/);
        await capture(page, "invite");
        await signIn(late, "elara");
        await late.goto(page.url());
        await expect(key(late, "Join match")).toBeVisible();
        await rival.goto(page.url());
        await expect(rival).toHaveURL(/\/login$/);
        await key(rival, "Create account").click();
        await rival.locator('[name="name"]').fill("Laurel");
        await rival.locator('[name="username"]').fill("laurel");
        await rival.locator('[name="email"]').fill("laurel@example.test");
        await rival.locator('[name="password"]').fill("wondrous-browser-test");
        await rival.locator('[name="password_confirmation"]').fill("wondrous-browser-test");
        await key(rival, "Create account").click();
        await expect(rival).toHaveURL(page.url());
        await key(rival, "Join match").click();
        await expect(late.getByRole("alert")).toContainText("invitation is no longer open");
        await late.getByRole("link", { name: "Go home" }).click();
        await expect(late.locator(".play-menu")).toBeVisible();
        const closed = await late.goto(page.url());
        expect(closed?.status()).toBe(403);
        await expect(late.getByRole("heading", { name: "Match unavailable" })).toBeVisible();
        await expect(late.locator(".war-table")).toHaveCount(0);
        await late.getByRole("link", { name: "Back to lobby" }).click();
        await expect(late.locator(".play-menu")).toBeVisible();
        for (let i = 0; i < 8; i++) {
            const p = i % 2 ? rival : page;
            await expect(p.locator(".prepare-intro h1")).toHaveText("Pick a champion");
            await expect(p.locator(".prepare-intro")).toContainText("Pick " + (Math.floor(i / 2) + 1) + " of 4");
            await expect(p.locator(".lineups img[alt=Footman]")).toHaveCount(4);
            await expect(p.locator(".picks")).not.toContainText("Footman");
            await p.locator(".picks button").first().click();
            if (i < 2) await capture(p, i ? "mobile-pick" : "pick");
            const posted = p.waitForResponse(
                (r) => r.url().endsWith("/actions") && r.request().method() === "POST",
            );
            await p.locator(".pick-foot button").click();
            expect((await posted).status()).toBe(200);
        }
        for (const p of [page, rival]) {
            await ready(p, "deploy");
            await expect(p.locator(".piece.friendly")).toHaveCount(6);
            await expect(p.locator(".piece.enemy")).toHaveCount(0);
            await expect(p.locator(".square.current")).toHaveCount(0);
            await expect(p.locator(".square.selectable")).toHaveCount(6);
        }
        await capture(page, "placement");
        await tile(page, "C1").click();
        await expect(tile(page, "C1")).toHaveAttribute("aria-pressed", "true");
        await capture(page, "placing");
        const oldLabel = await tile(page, "C1").getAttribute("aria-label");
        await tile(page, "D2").click();
        await expect(tile(page, "C1")).not.toHaveAttribute("aria-label", oldLabel!);
        await expect(tableSelected(page)).toHaveCount(0);
        await ready(page, "deploy");
        await tile(rival, "D7").tap();
        await expect(tile(rival, "B7")).toHaveAttribute("data-action", "deploy");
        await capture(rival, "mobile-placing");
        await tile(rival, "B7").tap();
        await expect(tile(rival, "B7")).toHaveClass(/occupied/);
        await page.getByTestId("end-turn").click();
        await ready(page, "wait");
        await rival.getByTestId("end-turn").click();
        await ready(page, "choose");
        await expect(page.locator(".piece.enemy")).toHaveCount(6);
        await expect(tile(page, "C1")).toHaveAccessibleName(/Footman/);
        await expect(tile(page, "E2")).toHaveAccessibleName(/Footman/);
        await capture(page, "choose");
        await tile(page, "C1").click();
        await page.locator(".order.move").click();
        await tile(page, "C2").click();
        await expect(tableSelected(page)).toHaveAttribute("data-square", "C2");
        await expect(key(page, "Undo move")).toHaveCount(0);
        const hostPiece = await finishRight(page, "east");
        await ready(rival, "choose");
        await expect(page.locator(hostPiece)).toHaveAttribute("data-facing", "east");
        await expect(rival.locator(hostPiece)).toHaveAttribute("data-facing", "west");
        await expect(tile(rival, "C2")).toHaveClass(/occupied/);
        await expect(rival.locator(".formation-sheet")).toContainText("moved to C2");
        await capture(rival, "mobile-choose");
        await tile(rival, "B7").tap();
        await rival.locator(".order.move").tap();
        await tile(rival, "B6").tap();
        await expect(tableSelected(rival)).toHaveAttribute("data-square", "B6");
        const guestPiece = await finishRight(rival, "west");
        await ready(page, "choose");
        await expect(page.locator(guestPiece)).toHaveAttribute("data-facing", "west");
        await expect(rival.locator(guestPiece)).toHaveAttribute("data-facing", "east");
        await resign(rival);
        await expect(page.locator(".result-sheet h1")).toHaveText("Victory!");
        await capture(page, "winner");
        await capture(rival, "loser");
        await page.getByRole("link", { name: "Review match" }).click();
        await expect(page).toHaveURL(/\/replay$/);
        await expect(page.getByRole("button", { name: /Play replay|^Play$/ }).first()).toBeVisible();
        await capture(page, "review");
        await key(page, "Next action").click();
        await expect(page.locator(".review-action h2")).toHaveText("Movement");
        await expect(tile(page, "C2")).toHaveClass(/occupied/);
        await key(page, "Switch perspective").click();
        await expect(page.locator(".square").first()).toHaveAttribute("data-square", "H1");
        await key(page, "Next turn").click();
        await expect(page.locator(".review-title")).toContainText("Turn 2");
        await expect(page.locator(hostPiece)).toHaveAttribute("data-facing", "west");
        await key(page, "Switch perspective").click();
        await expect(page.locator(hostPiece)).toHaveAttribute("data-facing", "east");
        await expect(page.locator(".guard-choice")).toHaveCount(0);
        await key(page, "Previous turn").click();
        await expect(page.locator(".review-title")).toContainText("Turn 1");
        await key(page, "First action").click();
        await expect(page.locator(".review-lineups")).toBeVisible();
        await expect(page.locator(".review-lineups img[alt=Footman]")).toHaveCount(2);
        await key(page, "Speed 1×").click();
        await key(page, "Play").click();
        await expect(key(page, "Pause")).toBeVisible();
        await expect(page.locator(".review-player label")).toContainText("Action 2 of");
        await key(page, "Pause").click();
        await key(page, "Last action").click();
        await expect(page.locator(".review-action h2")).toHaveText("Concession");
        await expect(page.locator(guestPiece)).toHaveAttribute("data-facing", "west");
        await page.setViewportSize({ width: 390, height: 844 });
        await capture(page, "mobile-review");
        await expect(key(page, "Play")).toBeInViewport({ ratio: 1 });
        if (process.env.WONDROUS_TEST_BROADCAST === "reverb") expect(privateUpdates).toBeGreaterThan(0);
        expect(errors).toEqual([]);
    } finally {
        await late.close();
        await second.close();
    }
});
function tableSelected(page: Page) {
    return page.locator(".square.current");
}

test("saved practice resumes at the current step and can be reviewed", async ({ page }) => {
    await signIn(page, "elara");
    await key(page, "Play first match").click();
    await ready(page, "move");
    const address = page.url();
    await tile(page, "D4").click();
    await ready(page, "attack");
    await page.goto("/");
    await page.getByRole("link", { name: "Resume practice" }).click();
    await expect(page).toHaveURL(address);
    await ready(page, "attack");
    await tile(page, "D5").click();
    await ready(page, "end");
    await page.getByTestId("end-turn").click();
    await ready(page, "attack");
    await expect(page.locator(".hero-cover")).toContainText("Ashen Ranger");
    await resign(page, true);
    await expect(page.getByRole("link", { name: "Review match" })).toHaveAttribute("href", /\/replay$/);
    await page.getByRole("link", { name: "Review match" }).click();
    await expect(page.locator(".review-title")).toContainText("Turn 1");
    await key(page, "Next action").click();
    await expect(page.locator(".review-action h2")).toHaveText("Movement");
    await key(page, "Next action").click();
    await expect(page.locator(".review-action h2")).toHaveText("Basic attack");
    await expect(page.locator(".review-action p")).toContainText("20");
    await capture(page, "review-attack");
    await page.evaluate(() => {
        const read = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (name: string, ...args: unknown[]) {
            return name === "webgl2" ? null : Reflect.apply(read, this, [name, ...args]);
        } as typeof read;
    });
    await key(page, "Detailed 3D review").click();
    await expect(page.getByText("3D is unavailable in this browser.")).toBeVisible();
    await key(page, "Use the illustrated board").click();
    await expect(page.locator(".review-action h2")).toHaveText("Basic attack");
    await page.getByRole("link", { name: "Match result" }).click();
    await page.getByRole("link", { name: "Back to lobby" }).click();
    await key(page, "Play the computer").click();
    await ready(page, "deploy");
    await resign(page, true);
    await page.getByRole("link", { name: "Back to lobby" }).click();
    await key(page, "Play the computer").click();
    await expect(page.locator(".wide-picks button")).toHaveCount(12);
    await capture(page, "solo-draft");
    for (let i = 0; i < 4; i++) {
        await expect(page.locator(".wide-picks button")).toHaveCount(12 - i);
        await page.locator(".wide-picks button").first().click();
        await page.locator(".pick-foot button").click();
    }
    await ready(page, "deploy");
    await page.getByTestId("end-turn").click();
    await ready(page, "choose");
    await expect(page.locator(".square.selectable")).toHaveCount(6);
    await capture(page, "standard");
});
