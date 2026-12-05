import { launch, login, BASE } from "./common.mjs";
const { browser, page, errors } = await launch();
const step = (m) => console.log("STEP", m);
try {
  await login(page);
  await page.getByRole("link", { name: "Avni" }).click();
  await page.waitForURL("**/help");
  step("on help");
  await page.getByRole("button", { name: /driver hasn't shown up/i }).click();
  await page.getByText(/treating this as urgent/i).waitFor({ timeout: 15000 });
  step("avni replied sev1");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "shots/10-chat-sev1.png" });
  await page.getByRole("link", { name: /track it/i }).click();
  await page.waitForURL("**/case?id=*");
  step("tracker open");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "shots/11-case-t0.png", fullPage: true });
  await page.getByText(/is on it and calling you now/i).first().waitFor({ timeout: 20000 });
  step("captain acked (simulated)");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "shots/12-case-acked.png", fullPage: true });
  await page.getByText(/Written resolution/i).waitFor({ timeout: 180000 });
  step("resolved");
  await page.screenshot({ path: "shots/13-case-resolved.png", fullPage: true });
} catch (e) { console.log("FAIL", e.message.split("\n")[0]); await page.screenshot({ path: "shots/fail.png", fullPage: true }); }
console.log("ERRORS:", JSON.stringify(errors, null, 1));
await browser.close();
