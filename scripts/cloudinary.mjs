// Run locally with Node 22.12+ and --experimental-strip-types. Never imported
// by the frontend. Only verified public delivery URLs are written to src/.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { deliveryFolder, originalPhotos, variants } from "../src/images.ts";

const [mode, input] = process.argv.slice(2);
if (!input || !["upload", "verify"].includes(mode)) {
  throw new Error(
    "Expected upload <external photo directory> or verify <public URLs JSON>.",
  );
}

async function upload(id) {
  const secret = process.env.CLOUDINARY_URL;
  if (!secret || !URL.canParse(secret))
    throw new Error("Missing server-side CLOUDINARY_URL.");
  const account = new URL(secret);
  if (
    account.protocol !== "cloudinary:" ||
    !account.username ||
    !account.password ||
    !/^[\w-]+$/.test(account.hostname)
  )
    throw new Error("Invalid Cloudinary configuration.");
  const file = await readFile(join(input, id + ".webp"));
  if (file.toString("ascii", 8, 12) !== "WEBP")
    throw new Error("Expected a WebP for " + id);
  const params = {
    folder: deliveryFolder,
    overwrite: "false",
    public_id: id,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const form = new FormData();
  const entries = Object.entries(params);
  for (const [key, value] of entries) form.set(key, value);
  const data = entries
    .map(([key, value]) => key + "=" + value)
    .sort()
    .join("&");
  form.set(
    "signature",
    createHash("sha256")
      .update(data + decodeURIComponent(account.password))
      .digest("hex"),
  );
  form.set("api_key", decodeURIComponent(account.username));
  form.set("file", new Blob([file], { type: "image/webp" }), id + ".webp");
  const res = await fetch(
    "https://api.cloudinary.com/v1_1/" + account.hostname + "/image/upload",
    {
      method: "POST",
      body: form,
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    },
  );
  if (!res.ok) throw new Error(id + " upload failed with HTTP " + res.status);
  const result = await res.json();
  if (result.public_id !== deliveryFolder + "/" + id)
    throw new Error("Unexpected public ID for " + id);
  return result.secure_url;
}

async function verify(id, original) {
  if (
    typeof original !== "string" ||
    !/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/(v\d+\/)?[\w./-]+$/.test(
      original,
    ) ||
    !original.endsWith("/" + deliveryFolder + "/" + id + ".webp") ||
    original.includes("..")
  )
    throw new Error(
      "Expected an untransformed public WebP URL in the website folder for " +
        id,
    );
  const frames =
    id === "tow-truck-fleet"
      ? ["hero", "card", "lightbox"]
      : ["card", "lightbox"];
  const urls = new Set([
    original,
    ...frames.flatMap((frame) =>
      variants(id, frame, original).map((v) => v.url),
    ),
  ]);
  for (const url of urls) {
    const r = await fetch(url, {
      headers: { Accept: "image/avif,image/webp,image/*" },
      signal: AbortSignal.timeout(30000),
      redirect: "error",
    });
    if (
      !r.ok ||
      !r.headers.get("content-type")?.startsWith("image/") ||
      !(await r.arrayBuffer()).byteLength
    )
      throw new Error(id + " delivery failed with HTTP " + r.status);
  }
}

const urls = mode === "verify" ? JSON.parse(await readFile(input, "utf8")) : {};
const verified = {};
for (const id of originalPhotos) {
  const url = mode === "upload" ? await upload(id) : urls[id];
  await verify(id, url);
  verified[id] = url;
  console.info("Verified", id);
}
await writeFile(
  new URL("../src/cloudinary.json", import.meta.url),
  JSON.stringify(verified, null, 2) + "\n",
);
