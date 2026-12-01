const allowedPath =
  /^(?:\/api\/compute\/outputs\/\d+\/(?:file|preview)\/|\/map|\/compute|\/business-flows|\/knowledge-base|\/resources\/catalog)$/;

export function hermesInternalLink(value: string, project: string) {
  if (
    !/^\/[^/\\]/.test(value) ||
    /[\\\r\n\t]/.test(value) ||
    !/^[1-9]\d*$/.test(project)
  )
    return;
  const origin = "https://platform.invalid";
  const url = new URL(value, origin);
  if (url.pathname === "/resources/knowledge-base")
    url.pathname = "/knowledge-base";
  if (url.origin !== origin || !allowedPath.test(url.pathname)) return;
  const scopes = url.searchParams.getAll("projectTagId");
  if (scopes.length && (scopes.length !== 1 || scopes[0] !== project)) return;
  url.searchParams.set("projectTagId", project);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function publicLink(value: unknown) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
