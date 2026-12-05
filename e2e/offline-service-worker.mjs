import { launch, login, BASE } from "./common.mjs";
const { browser, context, page, errors } = await launch();
const step = (m) => console.log("STEP", m);
try {
  await login(page);
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return { scope: reg.scope, active: Boolean(reg.active) };
  });
  console.log("SERVICE WORKER:", JSON.stringify(sw));
  // Download the trip pack (stores voucher blobs and warms the page cache)
  await page.getByRole("button", { name: /download now/i }).click();
  await page.getByText("Offline trip pack ready").waitFor({ timeout: 60000 });
  step("trip pack downloaded");
  const counts = await page.evaluate(async () => {
    const dbs = await indexedDB.databases();
    const names = await caches.keys();
    const out = {};
    for (const n of names) out[n] = (await (await caches.open(n)).keys()).length;
    return { dbs: dbs.map((d) => d.name), caches: out };
  });
  console.log("STORAGE:", JSON.stringify(counts));
  await page.reload();
  await page.getByText("Offline trip pack ready").waitFor({ timeout: 15000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);

  // Cut the network completely
  await context.setOffline(true);
  step("network cut (browser-level offline)");
  const targets = [
    ["/", /Trip readiness/],
    ["/day/2", /Tegalalang/],
    ["/vouchers", /Vouchers/],
    ["/contacts", /Emergency|emergency/],
    ["/promise-lock", /Promise Lock/],
    ["/help", /Avni/],
  ];
  for (const [path, re] of targets) {
    try {
      await page.goto(BASE + path, { timeout: 15000 });
      await page.getByText(re).first().waitFor({ timeout: 10000 });
      console.log("OFFLINE PAGE OK:", path);
    } catch (e) {
      console.log("OFFLINE PAGE FAIL:", path, e.message.split("\n")[0]);
    }
  }
  // Voucher with QR and blob document, offline
  await page.goto(BASE + "/vouchers");
  await page.getByText(/Hotel voucher: Bamboo Ridge/).first().click();
  await page.getByRole("img", { name: /Voucher QR code/ }).waitFor({ timeout: 10000 });
  await page.getByRole("img", { name: /Voucher document for/ }).waitFor({ timeout: 10000 });
  step("voucher detail offline: QR + stored document render");
  await page.screenshot({ path: "shots/70-voucher-offline.png", fullPage: true });
  // Offline banner appears via real browser offline event
  await page.goto(BASE + "/");
  await page.getByText(/You are offline/).first().waitFor({ timeout: 10000 });
  step("offline banner shown for real offline");
  // booking edit blocked offline
  await page.goto(BASE + "/edit");
  await page.getByText(/Booking changes need a connection/).first().waitFor({ timeout: 10000 });
  step("booking edit blocked with explanation offline");
  // an uncached page falls back gracefully
  await page.goto(BASE + "/some-page-never-visited").catch(() => {});
  await page.waitForTimeout(1500);
  console.log("Uncached route shows:", (await page.locator("body").innerText()).slice(0, 80).replace(/\n/g, " "));
  await context.setOffline(false);
} catch (e) { console.log("FAIL", e.message.split("\n")[0]); await page.screenshot({ path: "shots/fail.png", fullPage: true }); }
console.log("ERRORS:", JSON.stringify(errors.filter((e) => !/Failed to load resource|net::ERR/.test(e)), null, 1));
await browser.close();
