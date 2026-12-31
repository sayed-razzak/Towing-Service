// Run in an interactive Google Cloud Shell, outside the public app.
// No credentials in command arguments, the checkout, or terminal output.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { tmpdir } from "node:os";
import { Writable } from "node:stream";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const worker = "satha-upload-signer";
const preset = "satha_admin_signed";
const site = "https://satha-hydraulic-jeddah.vercel.app";
const formats = "jpeg,jpg,png,webp";
const endpoint = "https://api.cloudinary.com/v1_1/ddxjgw0im/upload_presets";
const directory = fileURLToPath(new URL("../worker/", import.meta.url));
const requireOK = (ok, message) => { if (!ok) throw new Error(message); };
const request = (url, init) => fetch(url, {
  ...init, redirect: "error", signal: AbortSignal.timeout(15000),
});

async function prompt(label) {
  const terminal = createInterface({
    input: process.stdin, terminal: true, historySize: 0,
    output: new Writable({ write(_data, _encoding, done) { done(); } }),
  });
  try {
    process.stdout.write(label + " (hidden, press Enter): ");
    const value = (await terminal.question("")).trim();
    requireOK(value && !/\s/.test(value), "Empty or invalid input. Run again.");
    return value;
  } finally {
    terminal.close();
    console.log();
  }
}

async function cloudinary(key, secret) {
  const headers = { Authorization: "Basic " + Buffer.from(key + ":" + secret).toString("base64") };
  const read = () => request(endpoint + "/" + preset, { headers });
  let result = await read();
  if (result.status === 404) {
    const created = await request(endpoint, {
      method: "POST", headers,
      body: new URLSearchParams({
        name: preset, unsigned: "false", overwrite: "false", allowed_formats: formats,
      }),
    });
    requireOK(created.ok, "Cloudinary preset creation failed (" + created.status + ").");
    result = await read();
  }
  requireOK(result.ok, "Cloudinary preset check failed (" + result.status + "). Check the key pair for ddxjgw0im.");
  const data = await result.json();
  const settings = data.settings || {};
  const allowed = String(settings.allowed_formats || "").toLowerCase().split(",").map(s => s.trim()).sort().join(",");
  requireOK(data.name === preset && data.unsigned === false && allowed === formats &&
    settings.overwrite === false && !settings.public_id_prefix && !settings.folder &&
    !settings.use_asset_folder_as_public_id_prefix,
    "Check " + preset + ": signed, jpg/jpeg/png/webp only, overwrite off, no public ID prefix. No existing preset was edited.");
  console.log("Signed Cloudinary preset verified.");
}

// Package with the pinned CLI before prompting. Neither CLI nor disk needs
// access to the user's token, the API key or the Cloudinary secret.
async function bundle() {
  const temp = mkdtempSync(tmpdir() + "/satha-worker-");
  try {
    const file = temp + "/worker.multipart";
    const run = spawnSync("wrangler", ["deploy", "--dry-run", "--outfile", file], {
      cwd: directory, timeout: 90000, encoding: "utf8",
      env: {
        PATH: process.env.PATH, HOME: temp, CI: "true",
        WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true",
      },
    });
    requireOK(run.status === 0, "Worker packaging failed. Check Node 22.19+ and the pinned Wrangler installation.");
    const bytes = readFileSync(file);
    const boundary = bytes.subarray(2, bytes.indexOf(13)).toString();
    const form = await new Response(bytes, {
      headers: { "Content-Type": "multipart/form-data; boundary=" + boundary },
    }).formData();
    const meta = JSON.parse(form.get("metadata"));
    requireOK(meta.main_module === "index.js" && form.get("index.js")?.size &&
      meta.bindings.some(b => b.name === "SIGN_LIMIT" && b.type === "ratelimit") &&
      meta.bindings.some(b => b.name === "SITE_ORIGIN" && b.text === site) &&
      meta.bindings.some(b => b.name === "CLOUDINARY_PRESET" && b.text === preset),
      "Unexpected Worker bundle or configuration.");
    console.log("Worker package verified.");
    return { form, meta };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

async function cloudflare(step, url, init, allowMissing = false) {
  console.log("→", step);
  const response = await request(url, init).catch(() => null);
  requireOK(response, step + ": network error. Check your connection and retry.");
  const data = await response.json().catch(() => null);
  const code = Number(data?.errors?.[0]?.code);
  if (allowMissing && response.status === 404 && code === 10007) return null;
  // API messages can contain submitted values. Print only the step and codes.
  requireOK(response.ok && data?.success === true, step + ": HTTP " + response.status +
    (Number.isSafeInteger(code) ? ", Cloudflare code " + code : ""));
  return data.result;
}

async function deploy(account, token, key, secret, { form, meta }) {
  requireOK(/^[a-f0-9]{32}$/.test(account), "Invalid Cloudflare Account ID.");
  const base = "https://api.cloudflare.com/client/v4/accounts/" + account + "/workers";
  const headers = { Authorization: "Bearer " + token };
  const { subdomain } = await cloudflare("Checking workers.dev", base + "/subdomain", { headers });
  requireOK(/^[a-z0-9-]{1,63}$/.test(subdomain || ""), "First choose a workers.dev subdomain on Workers Free.");
  const url = "https://" + worker + "." + subdomain + ".workers.dev/sign";
  const script = base + "/scripts/" + worker;
  const current = await cloudflare("Checking Worker name", script + "/settings", { headers }, true);
  if (current) {
    // A previous run may have uploaded the Worker but failed to enable its URL.
    // Never replace an existing script or expose a different one.
    const match = meta.bindings.every(b => current.bindings?.some(c =>
      c.type === b.type && c.name === b.name && c.text === b.text));
    const secrets = ["CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET", "FIREBASE_PROJECT_ID"];
    requireOK(match && secrets.every(name => current.bindings.some(b =>
      b.name === name && b.type === "secret_text")), "Worker already exists with different settings. No changes.");
    const remote = await request(script, { headers });
    const source = remote.ok && await remote.formData().catch(() => null);
    const module = source && source.get(meta.main_module);
    requireOK(module instanceof Blob && await module.text() === await form.get(meta.main_module).text(),
      "Worker already exists. Could not verify identical code. No changes.");
    console.log("Identical Worker found. Skipping upload.");
  } else {
    for (const [name, text] of Object.entries({
      FIREBASE_PROJECT_ID: "satha-jeddah", CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret,
    })) meta.bindings.push({ type: "secret_text", name, text });
    delete meta.keep_bindings;
    form.set("metadata", JSON.stringify(meta));
    await cloudflare("Uploading Worker and secret bindings", script + "?excludeScript=true", {
      method: "PUT", headers: { ...headers, "If-None-Match": "*" }, body: form,
    });
  }
  const route = script + "/subdomain";
  const status = await cloudflare("Checking public route", route, { headers });
  if (!status?.enabled) {
    await cloudflare("Enabling workers.dev route", route, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true, previews_enabled: false }),
    });
  }
  await verify(url);
}

async function verify(url) {
  for (let n = 0; n < 6; n++) {
    if (n) await sleep(3000);
    const result = await request(url, { method: "OPTIONS", headers: { Origin: site } }).catch(() => null);
    if (result?.status !== 204 || result.headers.get("access-control-allow-origin") !== site) continue;
    const denied = await request(url, { method: "POST", headers: { Origin: site } });
    requireOK(denied.status === 401, "Unexpected unauthenticated response. Do not connect yet.");
    console.log("Worker online. Unauthenticated uploads denied.");
    console.log("VITE_UPLOAD_SIGNER_URL=" + url);
    return;
  }
  throw new Error("Worker not verified yet. Check Cloudflare before retrying. URL: " + url);
}

async function main() {
  requireOK(process.stdin.isTTY && process.stdout.isTTY, "Use an interactive Cloud Shell terminal.");
  const presetOnly = process.argv[2] === "--preset-only";
  const pack = presetOnly ? null : await bundle();
  console.log("Cloudinary ddxjgw0im. Inputs will not appear as you paste.");
  const key = await prompt("Cloudinary API key");
  const secret = await prompt("Cloudinary API secret");
  await cloudinary(key, secret);
  if (presetOnly) return;
  console.log("Use a Workers Free account with a registered workers.dev subdomain.");
  const account = await prompt("Cloudflare Account ID");
  const token = await prompt("Temporary Cloudflare Workers Scripts Edit token");
  await deploy(account, token, key, secret, pack);
}

await main().catch(error => {
  console.error("Stopped:", error.message.slice(0, 200));
  process.exitCode = 1;
});
