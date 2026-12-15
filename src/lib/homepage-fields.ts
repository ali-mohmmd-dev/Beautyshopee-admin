import { defaultConcernSection, emptyImage } from "@/lib/model";

type Data = Record<string, any>;
export type HomepageRecord = {
  id: string;
  kind: string;
  slug: string;
  version: number;
  published: unknown;
  draft: unknown;
};
type Image = typeof emptyImage;
export type FieldValue = string | Image;
export type HomepageField = {
  id: string;
  recordId: string;
  key: string;
  label: string;
  type: "text" | "image";
  value: FieldValue;
  block?: true;
};
export type HomepageGroup = { title: string; fields: HomepageField[] };
type Path = (string | number)[];
type Definition = [key: string, label: string, fallback: string];

const fallbackBenefits = [
  {
    title: "Authentic brands",
    text: "Direct brand sourcing with GST invoice on every purchase. 100% original cosmetics.",
  },
  {
    title: "In-store shade testing",
    text: "Visit our shop at New Bus Stand, Tirur to test shades in natural light before buying.",
  },
  {
    title: "Expert advice",
    text: "Friendly beauty advisors in store to curate routines for your specific skin type.",
  },
  {
    title: "Local express delivery",
    text: "Same-day delivery options across Tirur and nearby areas with free delivery above ₹999.",
  },
];
const emptyLink = { label: "", href: "" };
function newBlock(key: string) {
  return {
    key,
    heading: "",
    text: "",
    enabled: true,
    image: emptyImage,
    link: emptyLink,
    items: [],
  };
}

export function getFieldValue(data: Data, key: string) {
  return key.split(".").reduce<any>((node, part) => node?.[part], data);
}

export function applyHomepageField(data: Data, field: HomepageField, value: FieldValue) {
  if (field.key.startsWith("brand-pillars.items|")) {
    const [, index, key] = field.key.split("|");
    const blocks = (data.blocks ??= []);
    let block = blocks.find((item: Data) => item.key === "brand-pillars.items");
    if (!block) {
      block = {
        ...newBlock("brand-pillars.items"),
        items: fallbackBenefits.map((item) => ({ ...item, image: emptyImage, link: emptyLink })),
      };
      blocks.push(block);
    }
    const item = block?.items?.[Number(index)];
    if (!item) throw Error("The store benefits changed. Reload and try again.");
    item[key] = value;
    return;
  }
  if (field.block) {
    const blocks = (data.blocks ??= []);
    let block = blocks.find((item: Data) => item.key === field.key);
    if (!block) {
      block = newBlock(field.key);
      blocks.push(block);
    }
    block[field.type] = value;
    return;
  }
  const parts = field.key.split(".");
  if (parts[0] === "heroBanner") {
    data.heroBanner ??= { desktopImage: emptyImage, mobileImage: emptyImage };
  }
  if (parts[0] === "concernSection") data.concernSection ??= { ...defaultConcernSection };
  const leaf = parts.pop()!;
  let parent: Data = data;
  for (const part of parts) parent = parent[part] ??= {};
  parent[leaf] = value;
}

const textSections: Record<string, Definition[]> = {
  Header: [
    ["site-header.text-6", "Language and currency label", "EN · ₹ INR"],
    [
      "site-header.text-10",
      "Wishlist empty message",
      "Your wishlist is empty — tap the heart on any product to save it.",
    ],
    ["site-header.placeholder-14", "Search placeholder", "Search products"],
    ["site-header.text-15", "Search results button", "View results"],
    ["site-header.text-17", "Cart heading", "Cart ("],
    ["site-header.text-19", "Order confirmation heading", "Thank you"],
    [
      "site-header.text-20",
      "Order confirmation message",
      "Your order has been received. We'll confirm it by phone shortly — or call the store directly at",
    ],
    ["site-header.text-21", "Continue shopping button", "Continue shopping"],
    ["site-header.text-22", "Empty cart message", "Your cart is empty. Add something beautiful."],
    ["site-header.text-25", "Subtotal label", "Subtotal"],
    ["site-header.text-26", "Place order button", "Place order · pay at store"],
    ["site-header.text-27", "Payment note", "Reserve online, pay on pickup or delivery in Tirur."],
    ["category-slider.text-skincare", "Skincare navigation label", "Skincare"],
    ["category-slider.text-sets", "Sets and kits navigation label", "Sets & Kits"],
    ["category-slider.text-bestsellers", "Bestsellers navigation label", "Bestsellers"],
    ["category-slider.text-lip-care", "Lip care navigation label", "Lip Care & Oils"],
    ["category-slider.text-eye-makeup", "Eye makeup navigation label", "Mascara & Eyes"],
    ["category-slider.text-sets-badge", "Sets and kits badge", "Offer"],
    ["category-slider.text-bestsellers-badge", "Bestsellers badge", "Popular"],
  ],
  "Shop by category": [["category-grid.text-0", "Section heading", "Shop by category"]],
  "Featured products": [
    ["product-carousel.text-0", "Section heading", "Featured this week"],
    ["product-carousel.text-2", "View all products button", "View all products"],
    ["product-card.text-0", "Quick add button", "Quick add"],
    ["product-card.text-bestseller", "Bestseller badge label", "Bestseller"],
    ["product-card.text-new", "New badge label", "New"],
    ["product-card.text-sample", "Sample product label", "Sample product"],
  ],
  "Editorial spotlight": [
    ["editorial-spotlight.text-4", "Spotlight product name", "Silk Lip Oil"],
    ["editorial-spotlight.text-5", "Discover button", "Discover"],
    ["editorial-spotlight.text-6", "Quick add button", "Quick add"],
  ],
  "Essentials kit": [
    [
      "bundle-showcase.text-0",
      "Kit introduction",
      "Four everyday icons in one box — our most-loved shades, paired for a complete look.",
    ],
    ["bundle-showcase.text-1", "Total value label", "Total value"],
    ["bundle-showcase.text-2", "Kit price label", "Kit price"],
    ["bundle-showcase.text-3", "Add to cart button", "Add to cart"],
    [
      "bundle-showcase.text-4",
      "Delivery and testers note",
      "Free delivery above ₹999 · Testers available in store at Tirur",
    ],
  ],
  Reviews: [
    ["reviews.text-1", "Heading lead-in", "Loved in"],
    ["reviews.text-city", "Review location", "Tirur"],
    ["reviews.text-2", "Customer reviews label", "customer reviews"],
    ["reviews.text-0", "Verified buyer label", "Verified buyer"],
    ["reviews.text-sample", "Sample review label", "Sample review"],
    ["reviews.text-customer", "Customer review label", "Customer review"],
  ],
  "Visit the store": [
    ["visit-section.text-0", "Heading lead-in", "Find us in"],
    ["visit-section.text-city", "Store location in heading", "Tirur"],
    [
      "visit-section.text-1",
      "Visit introduction",
      "Explore the entire collection in person, test shades in natural light with our beauty advisors, or call us to check stock and same-day delivery in Tirur.",
    ],
    ["visit-section.text-2", "Get directions button", "Get directions"],
    ["visit-section.text-3", "Call the shop button", "Call the shop"],
    ["visit-section.text-4", "Store location heading", "Store location"],
    ["visit-section.text-5", "Location note", "Located in: Foreign Market Tirur"],
    ["visit-section.text-6", "Opening hours heading", "Opening hours"],
    ["visit-section.text-7", "Opening hours note", "Open 7 days a week"],
    ["visit-section.text-8", "Phone and inquiries heading", "Phone & inquiries"],
    ["visit-section.text-9", "Support note", "Quick support for orders & shade guidance"],
  ],
  Footer: [
    ["site-footer.text-2", "Store and contact heading", "Store & contact"],
    ["site-footer.text-3", "Get directions link label", "Get directions"],
    ["site-footer.text-4", "Explore heading", "Explore"],
    [
      "site-footer.text-8",
      "Store description",
      "Tirur's trusted cosmetics destination — 100% authentic products, billed with GST.",
    ],
    ["site-footer.text-9", "Rating label", "Rated"],
    ["site-footer.text-10", "Reviews label", "reviews"],
    ["footer-content.text-0", "Popular searches heading", "Popular searches"],
  ],
  "Beauty letter": [
    ["site-footer.text-0", "Newsletter heading", "Beauty letter"],
    [
      "site-footer.text-1",
      "Newsletter introduction",
      "New arrivals, offers and restocks — straight to your inbox.",
    ],
    ["newsletter-form.placeholder-1", "Email placeholder", "Email address"],
    ["newsletter-form.text-3", "Join button", "Join"],
    ["newsletter-form.text-0", "Confirmation message", "You're on the list. Welcome."],
  ],
};

export function homepageGroups(home: HomepageRecord, records: HomepageRecord[]): HomepageGroup[] {
  const page = (home.draft ?? home.published ?? {}) as Data;
  const live = records.map((record) => ({ ...record, data: record.published as Data }));
  const site = live.find((record) => record.kind === "settings" && record.slug === "site");
  const bundle = live.find(
    (record) =>
      record.kind === "products" &&
      record.slug === "essentials-kit" &&
      record.data.bundleItems?.length,
  );
  const products = live.filter((record) => record.kind === "products");
  const groups: HomepageGroup[] = [];
  const addGroup = (title: string) => {
    const fields: HomepageField[] = [];
    groups.push({ title, fields });
    return fields;
  };
  const create = (
    fields: HomepageField[],
    recordId: string,
    key: string,
    label: string,
    type: HomepageField["type"],
    value: FieldValue,
    block?: true,
  ) => {
    fields.push({ id: recordId + ":" + key, recordId, key, label, type, value, block });
  };
  const textBlocks = (fields: HomepageField[], group: string) => {
    for (const [key, label, fallback] of textSections[group] ?? []) {
      const stored = page.blocks?.find((block: Data) => block.key === key)?.text;
      const global = site?.data.labels?.find((item: Data) => item.name === key)?.value;
      const value = String(stored ?? global ?? fallback)
        .replaceAll("&apos;", "'")
        .replaceAll("&amp;", "&")
        .replaceAll("&quot;", '"');
      create(fields, home.id, key, label, "text", value, true);
    }
  };
  const imageBlock = (
    fields: HomepageField[],
    key: string,
    label: string,
    fallback: Partial<Image>,
  ) => {
    const value = page.blocks?.find((block: Data) => block.key === key)?.image;
    create(fields, home.id, key, label, "image", { ...emptyImage, ...fallback, ...value }, true);
  };
  const textAt = (
    fields: HomepageField[],
    record: HomepageRecord | undefined,
    parts: Path,
    label: string,
    fallback = "",
  ) => {
    if (!record) return;
    const key = parts.join(".");
    create(
      fields,
      record.id,
      key,
      label,
      "text",
      String(getFieldValue(record.published as Data, key) ?? fallback),
    );
  };
  const imageAt = (
    fields: HomepageField[],
    record: HomepageRecord | undefined,
    parts: Path,
    label: string,
    fallback?: Partial<Image>,
  ) => {
    if (!record) return;
    const key = parts.join(".");
    const value = getFieldValue((record.id === home.id ? page : record.published) as Data, key);
    create(fields, record.id, key, label, "image", { ...emptyImage, ...fallback, ...value });
  };
  const labelsAt = (fields: HomepageField[], key: string, label: string) => {
    const values: Data[] = site?.data[key] ?? [];
    values.forEach((item, index) =>
      textAt(fields, site, [key, index, "label"], label + " · " + item.label),
    );
  };
  const itemFields = (
    fields: HomepageField[],
    record: HomepageRecord & { data: Data },
    image: Path,
  ) => {
    textAt(fields, record, ["name"], record.data.name + " · Name");
    imageAt(fields, record, image, record.data.name + " · Image");
  };

  const header = addGroup("Header");
  textAt(header, site, ["announcement"], "Announcement");
  imageAt(header, site, ["logo"], "Store logo");
  labelsAt(header, "headerLinks", "Navigation label");
  textBlocks(header, "Header");

  const hero = addGroup("Hero");
  const heroHeading = page.blocks?.find((block: Data) => block.key === "hero.text-heading")?.text;
  create(
    hero,
    home.id,
    "hero.text-heading",
    "Accessible banner heading",
    "text",
    heroHeading ??
      (site?.data.storeName || "Beauty Shoppee Tirur") + " — Tropical Charm beauty offers.",
    true,
  );
  imageAt(hero, home, ["heroBanner", "desktopImage"], "Desktop banner");
  imageAt(hero, home, ["heroBanner", "mobileImage"], "Mobile banner");
  const category = addGroup("Shop by category");
  textBlocks(category, "Shop by category");
  live
    .filter((record) => record.kind === "categories" && record.data.image?.url)
    .forEach((record) => itemFields(category, record, ["image"]));
  const concernConfig = site?.data.concernSection;
  if (concernConfig?.enabled !== false) {
    const concerns = addGroup("Shop by concern");
    textAt(concerns, site, ["concernSection", "heading"], "Section heading", "Shop by concern");
    if (concernConfig?.text)
      textAt(concerns, site, ["concernSection", "text"], "Section introduction");
    const visible = live.filter(
      (record) =>
        record.kind === "concerns" &&
        record.data.enabled !== false &&
        products.some((product) => product.data.concernIds?.includes(record.id)),
    );
    const selected: string[] = concernConfig?.concernIds ?? [];
    (selected.length
      ? selected.flatMap((id) => visible.filter((record) => record.id === id))
      : visible
    ).forEach((record) => itemFields(concerns, record, ["image"]));
  }

  const featured = addGroup("Featured products");
  textBlocks(featured, "Featured products");
  const featuredProducts = products.filter((record) => record.data.featured);
  featuredProducts.forEach((record) => itemFields(featured, record, ["images", 0]));
  const spotlight = addGroup("Editorial spotlight");
  for (const [key, label, oldKey] of [
    ["editorial-spotlight.src-0", "Spotlight background image", "editorial-spotlight.alt-1"],
    ["editorial-spotlight.image-2", "Spotlight product image", "editorial-spotlight.alt-3"],
  ]) {
    const image = page.blocks?.find((block: Data) => block.key === key)?.image;
    const alt = page.blocks?.find((block: Data) => block.key === oldKey)?.text;
    create(
      spotlight,
      home.id,
      key,
      label,
      "image",
      { ...emptyImage, alt: alt ?? "", ...image },
      true,
    );
  }
  textBlocks(spotlight, "Editorial spotlight");

  const brands = addGroup("Popular brands");
  const brandRecords = live.filter((record) => record.kind === "brands");
  const featuredBrands = brandRecords.filter(
    (record) => record.data.featured && !record.data.sample && record.data.logo?.url,
  );
  featuredBrands.forEach((record) => itemFields(brands, record, ["logo"]));
  if (!featuredBrands.length) {
    for (const [slug, name] of [
      ["maybelline-new-york", "Maybelline New York"],
      ["nivea", "NIVEA"],
      ["garnier", "Garnier"],
    ]) {
      const key = "popular-brands.text-" + slug;
      const value = page.blocks?.find((block: Data) => block.key === key)?.text ?? name;
      create(brands, home.id, key, name + " · Name", "text", value, true);
      imageBlock(brands, "popular-brands.image-" + slug, name + " · Logo", {
        url: "/brands/" + slug + ".svg",
        alt: name,
      });
    }
  }
  if (bundle) {
    const kit = addGroup("Essentials kit");
    textBlocks(kit, "Essentials kit");
    if (!bundle.data.featured) itemFields(kit, bundle, ["images", 0]);
    (bundle.data.bundleItems as Data[]).forEach((item, index) => {
      textAt(kit, bundle, ["bundleItems", index, "name"], item.name + " · Name");
      textAt(kit, bundle, ["bundleItems", index, "shade"], item.name + " · Shade");
      imageAt(kit, bundle, ["bundleItems", index, "image"], item.name + " · Image");
    });
  }
  const pillars = addGroup("Store benefits");
  const benefits =
    page.blocks?.find((block: Data) => block.key === "brand-pillars.items")?.items ??
    fallbackBenefits;
  (benefits as Data[]).forEach((item, index) => {
    for (const [key, label] of [
      ["title", "Title"],
      ["text", "Description"],
    ]) {
      create(
        pillars,
        home.id,
        ["brand-pillars.items", index, key].join("|"),
        "Benefit " + (index + 1) + " · " + label,
        "text",
        item[key],
      );
    }
  });
  const reviews = addGroup("Reviews");
  textBlocks(reviews, "Reviews");
  live
    .filter((record) => record.kind === "reviews" && !record.data.productId)
    .forEach((record) => {
      textAt(reviews, record, ["author"], record.data.author + " · Author");
      textAt(reviews, record, ["text"], record.data.author + " · Review");
      if (record.data.date)
        textAt(reviews, record, ["date"], record.data.author + " · Review date (YYYY-MM-DD)");
    });
  const visit = addGroup("Visit the store");
  textBlocks(visit, "Visit the store");
  for (const [key, label] of [
    ["storeName", "Store name"],
    ["address", "Address"],
    ["phone", "Phone"],
    ["hours", "Opening hours"],
  ]) {
    textAt(visit, site, [key], label);
  }
  textBlocks(addGroup("Beauty letter"), "Beauty letter");
  const footer = addGroup("Footer");
  textBlocks(footer, "Footer");
  labelsAt(footer, "footerLinks", "Footer link label");
  labelsAt(footer, "popularLinks", "Popular search label");
  textAt(footer, site, ["copyright"], "Copyright");
  (site?.data.footerImages as Data[] | undefined)?.forEach((_, index) =>
    imageAt(footer, site, ["footerImages", index], "Footer photo " + (index + 1)),
  );
  (site?.data.footerBlocks as Data[] | undefined)?.forEach((_, index) => {
    textAt(
      footer,
      site,
      ["footerBlocks", index, "heading"],
      "Footer text " + (index + 1) + " · Heading",
    );
    textAt(footer, site, ["footerBlocks", index, "text"], "Footer text " + (index + 1) + " · Body");
  });
  return groups.filter((group) => group.fields.length > 0);
}
