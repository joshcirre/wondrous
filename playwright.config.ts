import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:18121";
export default defineConfig({
    testDir: "./tests/browser",
    timeout: 45000,
    expect: { timeout: 7000 },
    workers: 1,
    reporter: "list",
    use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
    webServer: ["hit", "miss", "block"].map((roll, i) => ({
        command: "bash tests/browser/serve.sh " + (18121 + i) + " " + roll,
        url: "http://127.0.0.1:" + (18121 + i) + "/up",
        reuseExistingServer: false,
        gracefulShutdown: { signal: "SIGTERM", timeout: 3000 },
    })),
    projects: [
        { name: "chromium", use: { browserName: "chromium", viewport: { width: 1366, height: 768 } } },
        {
            name: "webkit",
            testMatch: "**/{court,tactics,queue}.spec.ts",
            use: {
                browserName: "webkit",
                viewport: { width: 390, height: 844 },
                isMobile: true,
                hasTouch: true,
            },
        },
        {
            name: "firefox",
            testMatch: "**/court.spec.ts",
            use: { browserName: "firefox", viewport: { width: 1280, height: 720 } },
        },
    ],
});
