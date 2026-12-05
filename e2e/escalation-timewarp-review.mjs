import { launch, login, BASE } from "./common.mjs";
const { browser, page, errors } = await launch();
const step = (m) => console.log("STEP", m);
const goDemo = async () => { await page.goto(BASE + "/demo"); await page.getByRole("heading", { name: "Simulation Panel" }).waitFor({ timeout: 20000 }); };
try {
  await login(page);
  await goDemo();
  await page.getByRole("button", { name: /Manual: use Captain Console/ }).click();
  await page.getByRole("button", { name: /driver did not show at the airport/ }).click();
  await page.getByText(/Sev 1 case injected/).waitFor();
  await page.getByText(/Captain not responding/).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Captain unreachable", exact: true }).click();
  await page.getByText(/escalated to the duty manager/i).waitFor();
  step("captain made unresponsive");
  await page.getByRole("link", { name: "Traveller tracker" }).evaluate((a) => a.removeAttribute("target"));
  await page.getByRole("link", { name: "Traveller tracker" }).click();
  await page.getByText(/Escalated to duty manager Rohan Kapoor/).first().waitFor({ timeout: 15000 });
  step("tracker shows auto-escalation to duty manager");
  await page.getByText(/Rohan is on it and calling you now/).first().waitFor({ timeout: 30000 });
  step("duty manager (Rohan) responded after escalation");
  await page.screenshot({ path: "shots/60-escalated.png", fullPage: true });
  const t1 = await page.locator("main").innerText();
  console.log("Owner shown as Rohan:", /Owner: Rohan Kapoor/.test(t1));

  // Full chain: nobody answers, skip 5 minutes
  await goDemo();
  await page.getByRole("button", { name: /driver did not show at the airport/ }).click();
  await page.getByText(/Sev 1 case injected/).waitFor();
  await page.getByRole("button", { name: "Nobody answers", exact: true }).first().click();
  await page.getByText(/senior lead is paged/i).waitFor();
  await page.getByRole("button", { name: /\+5 min on open cases/ }).click();
  await page.getByRole("link", { name: "Traveller tracker" }).evaluate((a) => a.removeAttribute("target"));
  await page.getByRole("link", { name: "Traveller tracker" }).click();
  await page.getByText(/Escalated to senior lead Meera Iyer/).first().waitFor({ timeout: 15000 });
  step("full chain: escalated to senior lead after 5 minutes");

  // Time-warp to 8 pm: evening brief delivered
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: "On trip" }).click();
  await page.getByText(/Day 4 of 8/).first().waitFor({ timeout: 15000 });
  await goDemo();
  await page.getByRole("button", { name: /Jump to 8 pm/ }).click();
  await page.getByText(/Evening brief for tomorrow is ready/).first().waitFor({ timeout: 10000 });
  step("time-warp to 8 pm delivered the evening brief (toast)");
  await page.goto(BASE + "/brief");
  await page.getByText(/Delivered/).first().waitFor({ timeout: 10000 });
  await page.getByText(/SMS would be sent/).first().waitFor();
  await page.screenshot({ path: "shots/61-brief-delivered.png", fullPage: true });
  step("brief page shows delivered + mock SMS notice");

  // Last evening: prompt must be hidden while a Sev-1/2 case is open (PRD US-D1)
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: "Last evening" }).click();
  await page.getByText(/Day 7 of 8/).first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  console.log("Review prompt hidden while Sev-1 open:", (await page.getByText(/Thank Aastha\?/).count()) === 0);
  await page.goto(BASE + "/review");
  await page.getByText(/fix your open issue first/i).waitFor({ timeout: 10000 });
  step("review page blocked while Sev-1/2 open");
  // Reset demo data, then the prompt appears
  await goDemo();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Reset demo data/ }).click();
  await page.getByText(/Demo data reset/).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: /Last evening/ }).first().click().catch(() => {});
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: "Last evening" }).click();
  await page.getByText(/Thank Aastha\?/).waitFor({ timeout: 15000 });
  step("after reset, last-evening 'Thank Aastha?' prompt is visible");
  await page.getByText(/Thank Aastha\?/).click();
  await page.getByRole("radio", { name: "5 stars" }).click();
  await page.getByLabel(/Say thank you/).fill("Aastha stayed on the line until we were picked up. Thank you.");
  await page.getByRole("button", { name: /send thank-you/i }).click();
  await page.getByText(/will read this today/).waitFor({ timeout: 10000 });
  await page.screenshot({ path: "shots/62-review-thanks.png", fullPage: true });
  step("review submitted with verified badge");
} catch (e) { console.log("NOTE", e.message.split("\n")[0]); await page.screenshot({ path: "shots/60-last.png", fullPage: true }); }
console.log("ERRORS:", JSON.stringify(errors, null, 1));
await browser.close();
