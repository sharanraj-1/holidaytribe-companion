import { launch, login, BASE } from "./common.mjs";
const { browser, context, page: app, errors } = await launch();
const step = (m) => console.log("STEP", m);
try {
  await login(app);
  const con = await context.newPage();
  await con.setViewportSize({ width: 1280, height: 900 });
  con.on("pageerror", (e) => errors.push("CONSOLE-PAGEERROR " + e.message));
  await con.goto(BASE + "/captain");
  await con.getByRole("heading", { name: "Captain Console" }).waitFor({ timeout: 20000 });
  await con.getByLabel(/Ops mode for new cases/).selectOption("manual");
  step("console open, ops mode = manual");

  // Traveller taps SOS Sev 1
  await app.bringToFront();
  await app.getByRole("button", { name: /SOS: get help now/i }).click();
  await app.getByRole("button", { name: /I am stranded or unsafe/i }).click();
  await app.getByText(/We're on it/).first().waitFor({ timeout: 15000 });
  step("traveller SOS sent");

  // Console receives it
  await con.bringToFront();
  await con.getByText(/New Sev 1 case/).first().waitFor({ timeout: 10000 });
  step("console shows new Sev-1 notification");
  await con.getByText(/urgent case/i).first().waitFor();
  await con.locator("section[aria-label='Incoming case queue'] button").filter({ hasText: /Sev 1/ }).first().click();
  await con.getByText("Avni's triage summary").waitFor();
  await con.waitForTimeout(500);
  await con.screenshot({ path: "shots/50-console-case.png", fullPage: true });
  await con.getByRole("button", { name: /acknowledge/i }).click();
  await con.getByText(/Acknowledged\. The traveller sees/).waitFor();
  step("captain acknowledged from console");

  // Traveller tracker updates live
  await app.bringToFront();
  await app.getByRole("button", { name: /open case tracker/i }).click();
  await app.getByText(/Aastha is on it and calling you now/).first().waitFor({ timeout: 10000 });
  const trk = await app.locator("main").innerText();
  console.log("Traveller sees console-driven ack (not scripted):", /Captain on it/.test(trk));
  await app.screenshot({ path: "shots/51-traveller-after-console-ack.png", fullPage: true });

  // Console posts update then resolves
  await con.bringToFront();
  await con.getByLabel("Post an update to the traveller").fill("Backup car dispatched, 12 minutes away. I am staying on the line.");
  await con.getByPlaceholder(/Next update ETA/).fill("12 minutes");
  await con.getByRole("button", { name: /send update/i }).click();
  await con.getByText("Update sent.").waitFor();
  await con.getByLabel("Resolve", { exact: true }).fill("You are in the backup car and on the way to the villa.");
  await con.getByPlaceholder(/Compensation/).fill("INR 1,500 ride credit");
  await con.getByRole("button", { name: /resolve case/i }).click();
  await con.getByText(/Resolved\. The traveller sees your note/).waitFor();
  step("captain resolved from console");
  await app.bringToFront();
  await app.getByText("Written resolution").waitFor({ timeout: 10000 });
  const t = await app.locator("main").innerText();
  console.log("Traveller sees console resolution + compensation:", /backup car/.test(t) && /1,500/.test(t));
  console.log("Traveller NOT shown scripted 'Simulated' text for this case:", !/simulated/i.test(t.replace(/Prototype:.*/s, "")));
  await app.screenshot({ path: "shots/52-traveller-resolved.png", fullPage: true });

  // Booking edit approval in manual mode
  await app.goto(BASE + "/edit");
  await app.getByRole("button", { name: /new change request/i }).click();
  await app.getByRole("button", { name: /Activity swap/ }).click();
  await app.locator("#target").selectOption({ label: "Day 5: Tanjung Benoa water sports package, shared boat" });
  await app.getByLabel(/Bali Swing/).check();
  await app.getByRole("button", { name: /check price/i }).click();
  await app.getByText(/Quote from Captain/i).waitFor({ timeout: 15000 });
  const q = await app.locator("main").innerText();
  console.log("Negative difference shown as refund:", /You get back/.test(q), /1,800/.test(q));
  await app.getByRole("button", { name: /confirm and get/i }).click();
  await app.getByText(/Waiting for Captain approval/).waitFor({ timeout: 10000 });
  await app.waitForTimeout(8000); // longer than the auto-apply delay
  console.log("Not auto-applied in manual mode:", !(await app.getByText("Change applied").count()));
  step("edit confirmed, waiting on Captain");
  await con.bringToFront();
  await con.getByRole("tab", { name: /Booking edits/ }).click();
  await con.getByText(/Confirmed: needs your approval/).waitFor({ timeout: 10000 });
  await con.screenshot({ path: "shots/53-console-edits.png", fullPage: true });
  await con.getByRole("button", { name: /approve and apply/i }).click();
  await con.getByText(/Approved and applied/).waitFor();
  await app.bringToFront();
  await app.getByText("Change applied").waitFor({ timeout: 10000 });
  step("Captain approved edit in console; traveller sees applied");
  await app.screenshot({ path: "shots/54-edit-applied.png", fullPage: true });
} catch (e) { console.log("FAIL", e.message.split("\n")[0]); for (const p of context.pages()) await p.screenshot({ path: `shots/fail-${context.pages().indexOf(p)}.png`, fullPage: true }); }
console.log("ERRORS:", JSON.stringify(errors, null, 1));
await browser.close();
