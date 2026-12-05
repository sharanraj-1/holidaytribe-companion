import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

// Screenshots are written to ./shots (relative to where you run the script)
mkdirSync("shots", { recursive: true });
export const BASE = process.env.BASE_URL ?? "http://localhost:3100";
export async function launch() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: [], serviceWorkers: "allow" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 300)); });
  return { browser, context, page, errors };
}
export async function login(page) {
  await page.goto(BASE + "/");
  await page.waitForURL("**/login", { timeout: 15000 });
  await page.getByRole("button", { name: /demo traveller/i }).click();
  await page.getByRole("button", { name: /send me a code/i }).click();
  await page.getByLabel(/6-digit code/i).fill("123456");
  await page.getByRole("button", { name: /verify and continue/i }).click();
  await page.getByRole("button", { name: /go to my trip/i }).click({ timeout: 15000 });
  await page.waitForURL(BASE + "/", { timeout: 15000 });
  await page.getByText("Trip readiness").first().waitFor({ timeout: 15000 });
}
