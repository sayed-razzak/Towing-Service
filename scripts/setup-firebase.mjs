// One-time, operator-only setup in Google Cloud Shell. Never imported by Vite.
// Uses gcloud's short-lived OAuth credential in memory, never a service key.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { build } from "esbuild";

const id = "satha-jeddah";
const project = "projects/" + id;
const email = "satha.jedda@gmail.com";
const host = "satha-hydraulic-jeddah.vercel.app";
const db = project + "/databases/(default)";
const docs = db + "/documents";
const homepage = docs + "/websiteContent/homepage";
const firebase = "https://firebase.googleapis.com/v1beta1/";
const auth = "https://identitytoolkit.googleapis.com/";
const firestore = "https://firestore.googleapis.com/v1/";
const rules = "https://firebaserules.googleapis.com/v1/";
const release = project + "/releases/cloud.firestore";

function ensure(condition, message) {
  if (!condition) throw Error(message);
}

async function readDefaults() {
  const bundle = await build({
    entryPoints: ["src/content.ts"], bundle: true, write: false,
    platform: "node", format: "esm",
  });
  const { initial, valid } = await import(
    "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
  );
  ensure(valid(initial), "Invalid site defaults.");
  const fields = {};
  for (const [key, value] of Object.entries(initial)) {
    fields[key] = typeof value === "string" ? { stringValue: value } : {
      arrayValue: { values: value.map(p => ({ stringValue: p.url + "|" + p.alt.trim() })) },
    };
  }
  return fields;
}

// Restrict diagnostics to public API identifiers. Some Auth responses include
// account data, so never print the raw response, request or access token.
function failureCode(data) {
  const info = data.error?.details?.find(d => d["@type"]?.endsWith("/google.rpc.ErrorInfo"));
  const reason = info?.reason || data.error?.status;
  const permission = info?.metadata?.permission;
  return [
    /^[A-Z_]{2,70}$/.test(reason) ? reason : "API_ERROR",
    /^(firebaseauth|firebase|serviceusage|datastore|firebaserules)\.[a-zA-Z.]+$/.test(permission) ? permission : "",
  ].filter(Boolean).join(" ");
}

async function checkAuthAccess(api) {
  const permissions = ["firebaseauth.configs.get", "firebaseauth.configs.update",
    "firebaseauth.users.get", "firebaseauth.users.create", "serviceusage.services.use"];
  const result = await api("https://cloudresourcemanager.googleapis.com/v1/" + project + ":testIamPermissions",
    "POST", { permissions });
  const missing = permissions.filter(p => !result.permissions?.includes(p));
  console.log("Auth IAM check:", missing.length ? "Missing " + missing.join(", ") : "All checked permissions granted.");
}

function googleClient() {
  const token = execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
  ensure(token, "Authorize Google Cloud Shell first.");
  let authProject = false;
  return async function api(url, method = "GET", body, optional = false) {
    const isAuth = url.startsWith(auth);
    const request = useProject => fetch(url, {
      method, redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json",
        ...(useProject ? { "X-Goog-User-Project": id } : {}),
      },
      body: body && JSON.stringify(body),
    });
    let result = await request(isAuth && authProject);
    // Cloud Shell may default to the SDK quota project. Only retry reads,
    // using the same identity and the unbilled target project checked below.
    if (isAuth && !authProject && result.status === 403 && (method === "GET" || url.endsWith(":lookup"))) {
      console.log("Auth default quota project:", failureCode(await result.json()));
      authProject = true;
      result = await request(true);
    }
    if (optional && result.status === 404) return null;
    const data = await result.json();
    if (!result.ok) {
      if (isAuth && result.status === 403) {
        await checkAuthAccess(api).catch(() => console.log("Auth IAM check unavailable."));
      }
      const endpoint = isAuth ? new URL(url).pathname.split("/").pop() : new URL(url).hostname;
      throw Error([method, endpoint, result.status, failureCode(data)].join(" "));
    }
    return data;
  };
}

async function inspectRules(api, source) {
  const current = await api(rules + release, "GET", undefined, true);
  if (!current) return { current };
  ensure(current.rulesetName.startsWith(project + "/rulesets/"), "Unexpected ruleset.");
  const files = (await api(rules + current.rulesetName)).source.files;
  ensure(files?.length === 1, "Review existing rules manually.");
  const text = files[0].content;
  if (text.trim() === source.trim()) return { current, installed: true };
  // Only the standard Firebase production-mode deny-all template is replaceable.
  const compact = text.replace(/\/\/[^\n]*/g, "").replace(/\s+/g, "");
  ensure(/^(?:rules_version=['"]2['"];)?servicecloud\.firestore\{match\/databases\/\{database\}\/documents\{match\/\{document=\*\*\}\{allowread,write:iffalse;\}\}\}$/.test(compact),
    "Custom or test-mode rules found. Review them manually before continuing.");
  return { current };
}

async function installRules(api, source, state) {
  if (state.installed) return;
  const created = await api(rules + project + "/rulesets", "POST", {
    source: { files: [{ name: "firestore.rules", content: source }] },
  });
  const next = { name: release, rulesetName: created.name };
  const latest = await api(rules + release, "GET", undefined, true);
  ensure(latest?.rulesetName === state.current?.rulesetName, "Rules changed during setup.");
  if (latest) await api(rules + release, "PATCH", { release: next });
  else await api(rules + project + "/releases", "POST", next);
  ensure((await api(rules + release)).rulesetName === created.name, "Check the rules release.");
}

async function webConfig(api) {
  const path = firebase + project + "/webApps";
  const list = await api(path);
  ensure(!list.nextPageToken && (list.apps?.length || 0) <= 1, "Multiple web apps. Select the correct one manually.");
  let app = list.apps?.[0];
  if (!app) {
    let job = await api(path, "POST", { displayName: "Satha Jeddah" });
    for (let n = 0; !job.done && n < 20; n++) {
      await wait(1500);
      job = await api(firebase + job.name);
    }
    app = job.response;
  }
  ensure(app?.appId, "Check the Web app in Firebase and retry.");
  const config = await api(path + "/" + app.appId + "/config");
  ensure(config.projectId === id && config.appId === app.appId && config.apiKey && config.authDomain,
    "Check the Firebase Web app config.");
  const out = join(mkdtempSync(join(homedir(), "satha-config-")), ".env.local");
  writeFileSync(out, [
    "VITE_FIREBASE_PROJECT_ID=" + id, "VITE_FIREBASE_APP_ID=" + config.appId,
    "VITE_FIREBASE_API_KEY=" + config.apiKey, "VITE_FIREBASE_AUTH_DOMAIN=" + config.authDomain, "",
  ].join("\n"), { flag: "wx", mode: 0o600 });
  console.log("Firebase browser settings saved privately in", out);
}

async function setup() {
  const fields = await readDefaults();
  const source = readFileSync("firestore.rules", "utf8");
  const api = googleClient();
  const step = message => console.log("→", message);
  step("Checking Spark project satha-jeddah. No billing or API changes.");
  const info = await api(firebase + project);
  ensure(info.projectId === id && info.state === "ACTIVE", "Project unavailable.");
  const billing = await api("https://cloudbilling.googleapis.com/v1/" + project + "/billingInfo");
  // Protobuf JSON can omit false. Never proceed with a linked billing account.
  ensure(billing.projectId === id && !billing.billingEnabled && !billing.billingAccountName,
    "Cannot confirm unbilled project. Stopped.");
  step("Checking the default Standard Firestore database and rules.");
  const database = await api(firestore + db);
  ensure(database.type === "FIRESTORE_NATIVE" && database.databaseEdition !== "ENTERPRISE"
    && database.freeTier === true, "The default native database must have the free quota.");
  const state = await inspectRules(api, source);
  step("Reading Firebase Authentication settings.");
  const configUrl = auth + "admin/v2/" + project + "/config";
  const config = await api(configUrl);
  const accounts = auth + "v1/" + project + "/accounts";
  const lookup = async () => (await api(accounts + ":lookup", "POST", { email: [email] })).users?.[0];
  step("Looking up the nominated Firebase Authentication account.");
  let user = await lookup();
  const adminPath = uid => {
    ensure(/^[A-Za-z0-9_-]{1,128}$/.test(uid), "Check the administrator UID.");
    return docs + "/admins/" + uid;
  };
  const read = path => api(firestore + path, "GET", undefined, true);
  let admin;
  if (user) {
    ensure(!user.disabled && user.email === email, "Check the owner account.");
    admin = await read(adminPath(user.localId));
    ensure(!admin || admin.fields?.active?.booleanValue === true, "Admin access was revoked. No changes.");
    ensure(admin || user.emailVerified === true, "Existing account is unverified. Verify ownership before granting access.");
  }
  step("Registering or reusing the project's only Web app.");
  await webConfig(api);
  step("Publishing and verifying the site's restricted Firestore rules.");
  await installRules(api, source, state);
  step("Checking email/password sign-in and the production hostname.");
  const patch = {};
  const mask = [];
  if (!config.signIn?.email?.enabled) {
    patch.signIn = { email: { enabled: true, passwordRequired: true } };
    mask.push("signIn.email.enabled", "signIn.email.passwordRequired");
  }
  if (!config.authorizedDomains?.includes(host)) {
    patch.authorizedDomains = [...(config.authorizedDomains || []), host];
    mask.push("authorizedDomains");
  }
  if (mask.length) await api(configUrl + "?updateMask=" + mask.join(","), "PATCH", patch);
  const checked = await api(configUrl);
  ensure(checked.signIn?.email?.enabled && checked.authorizedDomains?.includes(host), "Check Authentication settings.");
  const writes = [];
  if (!await read(homepage)) {
    writes.push({
      update: { name: homepage, fields: { version: { integerValue: "1" }, content: { mapValue: { fields } } } },
      updateTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false },
    });
  }
  if (!user) {
    step("Creating the nominated owner account for password reset. No email sent automatically.");
    // A fresh high-entropy temporary password is discarded immediately. Only
    // the mailbox owner can establish a usable password via Firebase reset.
    const created = await api(accounts, "POST", { email, password: randomBytes(40).toString("hex") });
    user = await lookup();
    ensure(user?.localId && created.localId === user.localId && user.email === email && !user.disabled,
      "Could not verify the newly created account.");
  }
  const path = adminPath(user.localId);
  if (!admin) writes.push({
    update: { name: path, fields: { active: { booleanValue: true } } },
    currentDocument: { exists: false },
  });
  step("Initializing only missing records and verifying access.");
  if (writes.length) await api(firestore + docs + ":commit", "POST", { writes });
  ensure((await read(path))?.fields?.active?.booleanValue === true &&
    (await read(homepage))?.fields?.content?.mapValue, "Inspect the Firestore documents.");
  console.log("Firebase setup verified. For a new account, use Authentication → Users → Reset password.");
}

await setup().catch(error => {
  console.error("Stopped:", error.message.slice(0, 220));
  process.exitCode = 1;
});
