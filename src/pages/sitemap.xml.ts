import type { APIRoute } from "astro";
import { getLegalPages, getPosts, getSolutions } from "../lib/content";

/**
 * The XML sitemap, in the same shape as the one dataflow.zone serves: a single
 * flat <urlset> with changefreq and priority on every entry, rather than the
 * sitemap-index.xml / sitemap-0.xml pair @astrojs/sitemap emits.
 *
 * Static pages are listed by hand — there are few enough that an explicit list
 * is clearer than route introspection, and it keeps /404 out. Blog posts, legal
 * pages and the service landing pages come from the content collections so a new
 * file can't be orphaned.
 */
// lastmod here is the date the page's content last changed; bump it by hand
// when the page really changes, not on every deploy.
const STATIC_ROUTES: Array<{ path: string; changefreq: string; priority: string; lastmod?: string }> = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/pricing", changefreq: "monthly", priority: "0.9", lastmod: "2026-10-07" },
  { path: "/integrations", changefreq: "monthly", priority: "0.8", lastmod: "2026-10-05" },
  { path: "/sitemap", changefreq: "monthly", priority: "0.4" },
];

/**
 * Paths are emitted exactly as written, so each must match the canonical tag of
 * the page it names. Pages are slashless (`format: 'preserve'` serves
 * /blogs/foo); the blog listing alone is /blogs/, because GitHub Pages
 * redirects a bare /blogs to the directory.
 */
const toAbsoluteUrl = (origin: string, routePath: string) => `${origin}${routePath}`;

const urlRow = (
  origin: string,
  route: { path: string; changefreq: string; priority: string; lastmod?: string }
) => {
  const loc = toAbsoluteUrl(origin, route.path);
  const lastmod = route.lastmod ? `<lastmod>${route.lastmod}</lastmod>` : "";
  return `<url><loc>${loc}</loc>${lastmod}<changefreq>${route.changefreq}</changefreq><priority>${route.priority}</priority></url>`;
};

export const GET: APIRoute = async ({ site }) => {
  const origin = (site?.toString() ?? "https://ledgerai.backoffice.digital").replace(/\/$/, "");
  const posts = await getPosts();
  const legal = await getLegalPages();
  const solutions = await getSolutions();

  // High priority: these are the pages the SEO briefs are written to rank.
  const solutionRoutes = solutions.map((entry) => ({
    path: entry.data.url,
    changefreq: "monthly",
    priority: "0.9",
  }));

  // Newest first, matching how the blog index reads.
  const blogRoutes = posts
    .map((entry) => ({
      path: `/blogs/${entry.id}`,
      changefreq: "monthly",
      priority: "0.7",
      lastmod: entry.data.updated ?? entry.data.date,
    }))
    .sort((a, b) => b.lastmod.localeCompare(a.lastmod));

  // The listing changes whenever its newest post does.
  const blogIndexRoute = {
    path: "/blogs/",
    changefreq: "weekly",
    priority: "0.8",
    lastmod: blogRoutes[0]?.lastmod,
  };

  const legalRoutes = legal.map((entry) => ({
    path: `/legal/${entry.id}`,
    changefreq: "yearly",
    priority: "0.4",
    lastmod: entry.data.updated,
  }));

  const xmlRows = [...STATIC_ROUTES, blogIndexRoute, ...solutionRoutes, ...blogRoutes, ...legalRoutes]
    .map((route) => urlRow(origin, route))
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xmlRows}</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
};
