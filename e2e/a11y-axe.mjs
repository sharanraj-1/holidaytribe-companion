import { launch, login, BASE } from "./common.mjs";
import { readFileSync } from "node:fs";
const axeSrc = readFileSync(new URL("../node_modules/axe-core/axe.min.js", import.meta.url), "utf8");
const { browser, page } = await launch();
await login(page);
const pages = ["/", "/day/2", "/vouchers", "/help", "/edit", "/feedback", "/brief", "/checklist", "/promise-lock", "/contacts", "/more", "/captain", "/demo"];
for (const p of pages) {
  await page.goto(BASE + p);
  await page.waitForTimeout(1500);
  await page.evaluate(axeSrc);
  const r = await page.evaluate(async () => {
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } });
    return res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0].target.join(" ").slice(0, 90), msg: (v.nodes[0].failureSummary || "").split("\n")[1]?.slice(0, 140) }));
  });
  console.log(p, r.length ? JSON.stringify(r) : "no violations");
}
await browser.close();
