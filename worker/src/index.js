import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
const folder = "satha-hydraulic-jeddah/admin";

async function authorized(token, project) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ["RS256"],
    issuer: "https://securetoken.google.com/" + project,
    audience: project,
    requiredClaims: ["sub", "exp", "iat", "auth_time"],
    maxTokenAge: 3600,
  });
  const uid = payload.sub;
  if (
    !uid ||
    uid.length > 128 ||
    !/^[-a-zA-Z0-9_]+$/.test(uid) ||
    payload.firebase?.sign_in_provider !== "password" ||
    !Number.isInteger(payload.auth_time) ||
    payload.auth_time > Date.now() / 1000
  )
    return;
  // Same non-writable allowlist as the editor, checked afresh on every signature.
  const result = await fetch(
    "https://firestore.googleapis.com/v1/projects/" +
      project +
      "/databases/(default)/documents/admins/" +
      uid,
    {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      cache: "no-store",
    },
  );
  if (result.ok && (await result.json()).fields?.active?.booleanValue === true)
    return uid;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin");
    if (
      !origin ||
      origin !== env.SITE_ORIGIN ||
      new URL(req.url).pathname !== "/sign"
    )
      return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "POST",
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const fail = (status) => new Response(null, { headers, status });
    if (req.method === "OPTIONS") return fail(204);
    if (req.method !== "POST") return fail(405);
    const auth = req.headers.get("authorization") || "";
    if (!auth.startsWith("Bearer ")) return fail(401);
    if (
      !env.FIREBASE_PROJECT_ID ||
      !env.CLOUDINARY_API_SECRET ||
      !env.CLOUDINARY_API_KEY ||
      !env.CLOUDINARY_PRESET
    )
      return fail(503);
    if (
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length") || Infinity) > 512
    )
      return fail(400);
    const uid = await authorized(auth.slice(7), env.FIREBASE_PROJECT_ID).catch(
      () => null,
    );
    if (!uid) return fail(403);
    if (!(await env.SIGN_LIMIT.limit({ key: uid })).success) return fail(429);
    const input = await req.json().catch(() => null);
    if (
      !input ||
      Object.keys(input).sort().join(",") !== "bytes,hash,mime" ||
      !Number.isSafeInteger(input.bytes) ||
      input.bytes <= 0 ||
      input.bytes > 10000000 ||
      !["image/jpeg", "image/png", "image/webp"].includes(input.mime) ||
      typeof input.hash !== "string" ||
      !/^[a-f0-9]{64}$/.test(input.hash)
    )
      return fail(400);
    const params = {
      allowed_formats: "jpg,jpeg,png,webp",
      asset_folder: folder,
      overwrite: "false",
      public_id: folder + "/" + input.hash,
      timestamp: String(Math.floor(Date.now() / 1000)),
      upload_preset: env.CLOUDINARY_PRESET,
    };
    const canonical = Object.keys(params)
      .sort()
      .map((k) => k + "=" + params[k])
      .join("&");
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(canonical + env.CLOUDINARY_API_SECRET),
    );
    const signature = Array.from(new Uint8Array(bytes), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    return Response.json(
      { ...params, signature, api_key: env.CLOUDINARY_API_KEY },
      { headers },
    );
  },
};
