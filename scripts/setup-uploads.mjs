// Run in an interactive Google Cloud Shell, outside the public app.
// No credentials in command arguments, the checkout, or terminal output.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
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

async function accountCheck(account, token) {
  requireOK(/^[a-f0-9]{32}$/.test(account), "Invalid Cloudflare Account ID.");
  const base = "https://api.cloudflare.com/client/v4/accounts/" + account + "/workers";
  const headers = { Authorization: "Bearer " + token };
  const response = await request(base + "/subdomain", { headers });
  requireOK(response.ok, "Check Workers Scripts Edit access and the workers.dev subdomain (" + response.status + ").");
  const domain = (await response.json()).result?.subdomain;
  requireOK(/^[a-z0-9-]{1,63}$/.test(domain || ""), "First choose a workers.dev subdomain on Workers Free.");
  const found = await request(base + "/scripts/" + worker + "/settings", { headers });
  requireOK(found.status === 404, found.ok ? "Worker already exists. Stopped without replacing it." :
    "Cannot verify the Worker name (" + found.status + ").");
  return "https://" + worker + "." + domain + ".workers.dev/sign";
}

function deploy(account, token, key, secret) {
  // Google Cloud Shell mounts /dev/shm in memory. Do not fall back to disk.
  const temp = mkdtempSync("/dev/shm/satha-");
  try {
    const file = temp + "/secrets.json";
    writeFileSync(file, JSON.stringify({
      FIREBASE_PROJECT_ID: "satha-jeddah", CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret,
    }), { flag: "wx", mode: 0o600 });
    const run = spawnSync("wrangler", ["deploy", "--secrets-file", file], {
      cwd: directory, timeout: 120000, encoding: "utf8",
      env: {
        PATH: process.env.PATH, HOME: temp, CI: "true",
        CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token,
        WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true",
      },
    });
    // Suppress CLI logs which could include private account values.
    const code = run.stderr?.match(/code: (\d{3,8})\b/i)?.[1];
    requireOK(run.status === 0, "Check Cloudflare Workers for deployment status." + (code ? " Cloudflare code " + code : ""));
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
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
  if (!presetOnly) {
    requireOK(spawnSync("wrangler", ["--version"], { cwd: directory }).status === 0,
      "Install Wrangler using the setup command first.");
  }
  console.log("Cloudinary ddxjgw0im. Inputs will not appear as you paste.");
  const key = await prompt("Cloudinary API key");
  const secret = await prompt("Cloudinary API secret");
  await cloudinary(key, secret);
  if (presetOnly) return;
  console.log("Use a Workers Free account with a registered workers.dev subdomain.");
  const account = await prompt("Cloudflare Account ID");
  const token = await prompt("Temporary Cloudflare Workers Scripts Edit token");
  const url = await accountCheck(account, token);
  console.log("Deploying " + worker + " to Workers …");
  deploy(account, token, key, secret);
  await verify(url);
}

await main().catch(error => {
  console.error("Stopped:", error.message.slice(0, 200));
  process.exitCode = 1;
});
