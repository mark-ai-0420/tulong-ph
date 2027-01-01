import { createHash } from "node:crypto";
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

// Production CSP regression checks: the served policy must use script hashes instead of
// 'unsafe-inline', every inline script in the HTML must be covered by a hash, and an
// inline script that is not in the build output must not run.
for (const route of [...routes, "/csp-smoke-missing-page"]) {
  test(`${route} is served with a hash-based script-src that blocks injected inline scripts`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        (window as unknown as { __cspViolations: string[] }).__cspViolations.push(event.effectiveDirective);
      });
    });
    const response = await page.goto(route, { waitUntil: "load" });
    expect(response?.status()).toBe(route.startsWith("/csp-smoke") ? 404 : 200);

    const csp = response?.headers()["content-security-policy"] ?? "";
    const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src ")) ?? "";
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    const hashes = new Set([...scriptSrc.matchAll(/'(sha256-[A-Za-z0-9+/=]+)'/g)].map((m) => m[1]));
    expect(hashes.size).toBeGreaterThan(0);

    const html = await response!.text();
    const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/\ssrc\s*=/i.test(m[1]));
    expect(inlineScripts.length).toBeGreaterThan(0);
    for (const match of inlineScripts) {
      const hash = "sha256-" + createHash("sha256").update(match[2], "utf8").digest("base64");
      expect(hashes.has(hash), `inline script on ${route} is covered by the CSP`).toBe(true);
    }

    await page.waitForTimeout(500);
    const result = await page.evaluate(() => {
      (window as unknown as { __injectedRan: number }).__injectedRan = 0;
      const script = document.createElement("script");
      script.textContent = "window.__injectedRan = 1";
      document.body.appendChild(script);
      return new Promise<{ ran: number; violations: string[] }>((resolve) =>
        setTimeout(
          () =>
            resolve({
              ran: (window as unknown as { __injectedRan: number }).__injectedRan,
              violations: (window as unknown as { __cspViolations: string[] }).__cspViolations,
            }),
          300,
        ),
      );
    });
    expect(result.ran).toBe(0);
    expect(result.violations).toContain("script-src-elem");
  });
}
