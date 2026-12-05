import { launch, login, BASE } from "./common.mjs";
const { browser, page, errors } = await launch();
const step = (m) => console.log("STEP", m);
try {
  await login(page);
  await page.getByRole("link", { name: /demo and simulation panel/i }).click();
  await page.waitForURL("**/demo");
  await page.getByRole("switch").first().click();
  step("offline toggled");
  // back to the traveller app (client nav keeps JS state)
  await page.getByRole("link", { name: /open traveller app/i }).evaluate((a) => a.removeAttribute("target"));
  await page.getByRole("link", { name: /open traveller app/i }).click();
  await page.waitForURL(BASE + "/");
  await page.getByText(/You are offline/i).first().waitFor();
  step("offline banner visible");
  await page.getByRole("button", { name: /SOS: get help now/i }).click();
  await page.getByText(/No connection. Use SMS or a call/i).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "shots/20-offline-sos.png" });
  step("offline SOS panel shown");
  await page.getByRole("link", { name: /send sos sms/i }).evaluate((a) => a.addEventListener("click", (e) => e.preventDefault(), true));
  await page.getByRole("link", { name: /send sos sms/i }).click();
  await page.getByText(/SMS would be sent/i).waitFor();
  step("mock SMS notice shown");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Avni" }).click();
  await page.waitForURL("**/help");
  await page.getByLabel("Message Avni").fill("I lost my passport and we are stranded");
  await page.getByRole("button", { name: /send message/i }).click();
  await page.getByText(/Queued, not sent yet/i).first().waitFor();
  await page.getByText(/sounds urgent/i).waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "shots/21-offline-chat.png", fullPage: true });
  step("offline chat queued + local escalation");
  // ask a Sev-3 question offline: answered from trip pack
  await page.getByLabel("Message Avni").fill("What time is my pickup tomorrow?");
  await page.getByRole("button", { name: /send message/i }).click();
  await page.getByText(/Answered from your offline trip pack/i).waitFor();
  step("sev3 answered offline from pack");
  // go online again
  await page.getByRole("link", { name: /demo and simulation panel/i }).click();
  await page.waitForURL("**/demo");
  await page.getByRole("switch").first().click();
  await page.getByRole("link", { name: /open traveller app/i }).evaluate((a) => a.removeAttribute("target"));
  await page.getByRole("link", { name: /open traveller app/i }).click();
  await page.getByRole("link", { name: "Avni" }).click();
  await page.getByText(/Back online\./i).first().waitFor({ timeout: 20000 });
  step("synced after reconnect: 'Back online' reply appeared");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "shots/22-after-sync.png", fullPage: true });
  const queued = await page.getByText(/Queued, not sent yet/i).count();
  console.log("remaining queued bubbles:", queued);
} catch (e) { console.log("FAIL", e.message.split("\n")[0]); await page.screenshot({ path: "shots/fail.png", fullPage: true }); }
console.log("ERRORS:", JSON.stringify(errors, null, 1));
await browser.close();
