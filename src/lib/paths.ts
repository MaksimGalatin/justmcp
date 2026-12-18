import type { Locale } from "../site.config.ts";

export function withLocale(locale: Locale, path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const slashed = normalized.endsWith("/") ? normalized : `${normalized}/`;
  if (locale === "zh") return slashed === "/" ? "/zh/" : `/zh${slashed}`;
  return slashed;
}

/** Zh server URLs exist only for listings with Chinese copy. Others stay on the English page. */
export function serverPath(
  locale: Locale,
  server: { owner: string; slug: string; hasZh?: boolean },
): string {
  const shown: Locale = locale === "zh" && !server.hasZh ? "en" : locale;
  return withLocale(shown, `/servers/${server.owner}/${server.slug}/`);
}

export function categoryPath(locale: Locale, slug: string): string {
  return withLocale(locale, `/category/${slug}/`);
}

export function collectionPath(locale: Locale, slug: string): string {
  return withLocale(locale, `/best/${slug}/`);
}

export function skillPath(locale: Locale): string {
  return withLocale(locale, "/skills/");
}

export function skillDetailPath(locale: Locale, slug: string): string {
  return withLocale(locale, `/skills/${slug}/`);
}

export function allMcpPath(locale: Locale): string {
  return withLocale(locale, "/all/");
}

export function connectPath(locale: Locale): string {
  return withLocale(locale, "/connect/");
}

export function guidePath(locale: Locale, slug: string): string {
  return withLocale(locale, `/use-with/${slug}/`);
}

export function registryGuidePath(locale: Locale): string {
  return withLocale(locale, "/use-with/mcp-registry/");
}

export function submitDirectoriesPath(): string {
  return "/guides/where-to-submit-mcp-server/";
}

export function comparePath(locale: Locale, slug: string): string {
  return withLocale(locale, `/compare/${slug}/`);
}

export function alternativePath(locale: Locale, slug: string): string {
  return withLocale(locale, `/alternatives/${slug}/`);
}

export function serviceHubPath(locale: Locale, slug: string): string {
  return withLocale(locale, `/mcp/${slug}/`);
}

export function authorHubPath(locale: Locale, slug: string): string {
  return withLocale(locale, `/authors/${slug}/`);
}
