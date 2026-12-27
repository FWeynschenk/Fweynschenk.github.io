import { games } from "../data/games.js";

const list = games.filter((g) => g.play);
const pages = ["/", "/games/", ...list.map((g) => g.href), ...list.map((g) => `/games${g.href}`), "/dotsmap/", "/ppbricks/", "/uuids/"];

export const get = () => ({
  body: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>https://flwe.nl${p}</loc></url>`).join("\n")}
</urlset>
`
});
