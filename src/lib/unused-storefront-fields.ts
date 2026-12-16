// Keep this list limited to fields confirmed unused by the storefront.
export function unusedStorefrontKey(key: string): boolean {
  return key.startsWith("newsletter-form.") ||
    key === "site-footer.text-0" || key === "site-footer.text-1" ||
    /^brand-pillars\.(aria-label-0|text-[1-4])$/.test(key) ||
    (key.startsWith("hero.") && !["hero.banner", "hero.banner-alt", "hero.text-heading"].includes(key));
}

export function cleanStorefrontFields(kind: string, value: Record<string, any>) {
  const result = { ...value };
  if (kind === "pages" && value.path === "/" && Array.isArray(value.blocks)) {
    result.blocks = value.blocks.filter((block: { key: string }) => !unusedStorefrontKey(block.key));
  }
  if (kind === "settings") {
    delete result.newsletterHeading;
    delete result.newsletterText;
    if (Array.isArray(value.labels)) {
      result.labels = value.labels.filter((label: { name: string }) => !unusedStorefrontKey(label.name));
    }
  }
  return result;
}
