import { defineConfig, type Connect } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { readFileSync, writeFileSync } from "node:fs";
import { b } from "./src/business";
import { favicon, heroId, photoProps } from "./src/images";
const hero = photoProps(heroId, "hero");
const origin =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL);
const url = origin ? new URL("/", origin).href : "";
const mark = readFileSync("public/mark.svg", "utf8");
const font = readFileSync("src/logo.woff", "base64");
for (const mode of ["full", "dark", "compact"]) {
  const compact = mode === "compact",
    dark = mode === "dark";
  const width = compact ? 268 : 338;
  writeFileSync(
    "public/" + mode + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 62"><style>@font-face{font-family:brand;src:url(data:font/woff;base64,${font})}text{font-family:brand;fill:${dark ? "white" : "#101d33"}}</style>${mark.replace("<svg ", `<svg x="${width - 110}" y="1" width="110" height="60" `)}<text x="${width - 116}" direction="rtl" y="${compact ? 26 : 40}" font-size="${compact ? 21 : 24}">${compact ? b.brand.replace(" جدة", "") + '<tspan x="152" y="52">جدة</tspan>' : b.brand}</text></svg>`,
  );
}
const adminRoute: Connect.NextHandleFunction = (req, _res, next) => {
  if (/^\/admin(\/dashboard)?\/?$/.test(req.url?.split("?")[0] || ""))
    req.url = "/admin.html";
  next();
};
export default defineConfig({
  build: { rollupOptions: { input: ["index.html", "admin.html"] } },
  plugins: [
    {
      name: "admin-routes",
      configureServer(server) {
        server.middlewares.use(adminRoute);
      },
      configurePreviewServer(server) {
        server.middlewares.use(adminRoute);
      },
    },
    react(),
    tailwind(),
    {
      name: "metadata",
      transformIndexHtml(html) {
        return html
          .replace("@favicon", favicon)
          .replace("@heroSrcSet", hero.srcSet)
          .replace("@heroSizes", hero.sizes)
          .replace(
            "@seo",
            `<title>${b.title}</title><meta name="description" content="${b.description}">
 <meta property="og:title" content="${b.title}"><meta property="og:description" content="${b.description}"><meta property="og:locale" content="ar_SA"><meta property="og:type" content="website"><meta property="og:image" content="${url || "/"}share.jpg"><meta property="og:image:alt" content="${b.brand}">
 ${url ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}">` : ""}
 <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "AutomotiveBusiness", name: b.brand, telephone: b.tel.slice(4), email: b.email, address: b.address, areaServed: b.destinations, openingHours: "Mo-Su 00:00-24:00", url: url || undefined })}</script>`,
          )
          .replace("@tel", b.tel);
      },
      generateBundle(options) {
        if (options.dir?.endsWith(".render")) return;
        this.emitFile({
          type: "asset",
          fileName: "robots.txt",
          source:
            "User-agent: *\nAllow: /\n" +
            (url ? "Sitemap: " + url + "sitemap.xml\n" : ""),
        });
        if (url)
          this.emitFile({
            type: "asset",
            fileName: "sitemap.xml",
            source: `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url}</loc></url></urlset>`,
          });
      },
    },
  ],
});
