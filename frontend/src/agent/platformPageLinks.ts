const pages = {
  business_flows: "/business-flows",
  map: "/map",
  resources: "/resources/catalog",
  compute: "/compute",
  knowledge: "/resources/knowledge-base",
} as const;

export function platformPageUrl(page: unknown, projectId: number) {
  if (
    typeof page !== "string" ||
    !Object.prototype.hasOwnProperty.call(pages, page) ||
    !Number.isSafeInteger(projectId) ||
    projectId <= 0
  )
    return null;
  const query = new URLSearchParams({ projectTagId: String(projectId) });
  return `${pages[page as keyof typeof pages]}?${query}`;
}
