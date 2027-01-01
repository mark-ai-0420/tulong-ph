import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const routes = ["/", "/edukasyon", "/manggagawa", "/install", "/privacy"];
const axePath = require.resolve("axe-core/axe.min.js");

type AxeViolation = { id: string; nodes: { target: unknown[] }[] };

for (const route of routes) {
  test(`${route} loads without errors or accessibility violations`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    const response = await page.goto(route, { waitUntil: "load" });
    expect(response?.status()).toBe(200);
    // Give hydration and service-worker registration a moment to surface errors.
    await page.waitForTimeout(1500);

    // Load axe through Playwright evaluation, which is not subject to the page CSP.
    // addScriptTag inserts an inline <script>, which the hash-based script-src blocks.
    await page.evaluate(readFileSync(axePath, "utf8"));
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as {
        axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: AxeViolation[] }> };
      }).axe;
      const result = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      });
      return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
    });
    expect(errors).toEqual([]);
    expect(violations).toEqual([]);
  });
}
