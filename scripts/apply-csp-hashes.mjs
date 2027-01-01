// Post-build step: replace script-src 'unsafe-inline' with SHA-256 hashes of every
// inline <script> in the prerendered HTML. All pages of this site are statically
// prerendered, so the inline scripts (theme bootstrap, JSON-LD, Next.js RSC flight
// data) are fixed at build time and can be allow-listed by hash. This keeps static
// generation and CDN caching, unlike a nonce, which forces dynamic rendering.
//
// Runs automatically as the npm "postbuild" step after "next build".
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const nextDir = path.join(root, ".next");
const OLD = "script-src 'self' 'unsafe-inline'";

function fail(message) {
  console.error("[csp-hashes] " + message);
  process.exit(1);
}

function htmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(p));
    else if (entry.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const files = [
  ...htmlFiles(path.join(nextDir, "server", "app")),
  ...htmlFiles(path.join(nextDir, "server", "pages")),
];
if (files.length === 0) fail("no prerendered HTML found; run next build first");

// Guard: every app route must be prerendered, otherwise its HTML is rendered per
// request and its inline scripts cannot be covered by build-time hashes.
const prerender = JSON.parse(fs.readFileSync(path.join(nextDir, "prerender-manifest.json"), "utf8"));
const dynamicRoutes = JSON.parse(fs.readFileSync(path.join(nextDir, "routes-manifest.json"), "utf8")).dynamicRoutes ?? [];
if (dynamicRoutes.length > 0) fail("dynamic routes present: " + dynamicRoutes.map((r) => r.page).join(", "));
const appPaths = JSON.parse(fs.readFileSync(path.join(nextDir, "app-path-routes-manifest.json"), "utf8"));
for (const route of Object.values(appPaths)) {
  if (route.includes("/api/") || route.startsWith("/api")) continue;
  if (route.includes("[")) fail("dynamic segment route " + route + " is not statically hashable");
  if (!(route in prerender.routes)) fail("route " + route + " is not prerendered");
}

const hashes = new Set();
let inlineCount = 0;
for (const file of files) {
  const html = fs.readFileSync(file, "utf8");
  if (/\son[a-z]+\s*=\s*["']/i.test(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ""))) {
    // Inline event handler attributes are also governed by script-src and cannot be hashed.
    fail("inline event handler attribute found in " + path.relative(root, file));
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc\s*=/i.test(m[1])) continue;
    inlineCount++;
    hashes.add("'sha256-" + crypto.createHash("sha256").update(m[2], "utf8").digest("base64") + "'");
  }
}
if (hashes.size === 0) fail("no inline scripts found");
const hashList = [...hashes].sort().join(" ");

function rewrite(csp) {
  const directives = csp.split(";").map((d) => d.trim()).filter(Boolean);
  let found = false;
  const next = directives.map((d) => {
    if (!d.startsWith("script-src ")) return d;
    if (d !== OLD) fail("unexpected script-src directive: " + d);
    found = true;
    return "script-src 'self' " + hashList;
  });
  if (!found) fail("script-src directive not found");
  return next.join("; ");
}

let changed = 0;
const manifestPath = path.join(nextDir, "routes-manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
for (const rule of manifest.headers ?? []) {
  for (const h of rule.headers) {
    if (h.key.toLowerCase() === "content-security-policy") {
      h.value = rewrite(h.value);
      changed++;
    }
  }
}
if (changed === 0) fail("no Content-Security-Policy header in routes-manifest.json");
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

// Keep the copy embedded in required-server-files.json consistent (standalone output).
const rsfPath = path.join(nextDir, "required-server-files.json");
if (fs.existsSync(rsfPath)) {
  const rsf = JSON.parse(fs.readFileSync(rsfPath, "utf8"));
  let touched = false;
  for (const rule of rsf.config?.headers ? [] : []) void rule;
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === "object") {
      if (typeof node.key === "string" && node.key.toLowerCase() === "content-security-policy" && typeof node.value === "string" && node.value.includes(OLD)) {
        node.value = rewrite(node.value);
        touched = true;
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(rsf);
  if (touched) fs.writeFileSync(rsfPath, JSON.stringify(rsf, null, 2));
}

const csp = manifest.headers.flatMap((r) => r.headers).find((h) => h.key.toLowerCase() === "content-security-policy").value;
console.log("[csp-hashes] " + files.length + " HTML files, " + inlineCount + " inline scripts, " + hashes.size + " unique hashes, CSP length " + csp.length + " bytes");
