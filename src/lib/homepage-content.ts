import "server-only";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { Conflict } from "@/lib/content";
import { db } from "@/lib/db";
import {
  applyHomepageField,
  homepageGroups,
  type FieldValue,
  type HomepageGroup,
  type ProductOption,
} from "@/lib/homepage-fields";
import { bundleProductIdsSchema, imageSchema, schemas, type Kind } from "@/lib/model";

export const homepageRequest = z.object({
  action: z.enum(["save", "publish"]),
  version: z.number().int().positive(),
  edits: z
    .array(
      z.object({
        id: z.string().max(250),
        version: z.number().int().positive(),
        value: z.union([z.string().max(30000), imageSchema, bundleProductIdsSchema]),
      }),
    )
    .max(500),
});

const select = { id: true, kind: true, slug: true, draft: true, published: true, version: true };
type ContentDb = Pick<typeof db, "content">;

export async function loadHomepage(dbClient: ContentDb = db) {
  const [records, catalog] = await Promise.all([
    dbClient.content.findMany({
      where: {
        archivedAt: null,
        OR: [
          { kind: "pages", slug: "home" },
          { kind: "products", slug: "essentials-kit", published: { not: Prisma.DbNull } },
          { kind: { in: ["settings", "reviews"] }, published: { not: Prisma.DbNull } },
        ],
      },
      select,
      orderBy: { createdAt: "asc" },
    }),
    dbClient.content.findMany({
      where: {
        archivedAt: null,
        published: { not: Prisma.DbNull },
        kind: { in: ["products", "categories"] },
      },
      select: { id: true, kind: true, slug: true, title: true, published: true },
    }),
  ]);
  const home = records.find((record) => record.kind === "pages" && record.slug === "home");
  if (!home) throw Error("Homepage record is missing.");
  const categories = new Map<string, { id: string; title: string }>();
  for (const record of catalog) {
    if (record.kind === "categories") {
      const data = record.published as { name?: string };
      categories.set(record.id, { id: record.id, title: data.name || record.title });
    }
  }
  const products = catalog
    .flatMap((record): ProductOption[] => {
      if (record.kind !== "products") return [];
      const data = record.published as {
        name?: string;
        images?: { url?: string }[];
        categoryIds?: string[];
      };
      return [
        {
          id: record.id,
          slug: record.slug,
          title: data.name || record.title,
          image: data.images?.[0]?.url ?? "",
          categories: (data.categoryIds ?? []).flatMap((id) => {
            const category = categories.get(id);
            return category ? [category] : [];
          }),
        },
      ];
    })
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return { home, records: records.filter((record) => record.id !== home.id), products };
}

type Data = Record<string, any>;
type Edit = z.infer<typeof homepageRequest>["edits"][number];

export async function saveHomepage(input: z.infer<typeof homepageRequest>) {
  return db.$transaction((tx) => saveHomepageTransaction(tx, input), {
    isolationLevel: "Serializable",
    timeout: 35000,
  });
}

export async function saveHomepageTransaction(
  tx: Prisma.TransactionClient,
  input: z.infer<typeof homepageRequest>,
) {
  const { home, records, products } = await loadHomepage(tx);
  if (home.version !== input.version)
    throw new Conflict("The homepage changed. Reload before saving.");
  const sources = new Map([home, ...records].map((record) => [record.id, record]));
  const fields = new Map(
    homepageGroups(home, records, products)
      .flatMap((group) => group.fields)
      .map((field) => [field.id, field]),
  );
  const edited = new Map<string, { draft: Data; published: Data }>();
  const seen = new Set<string>();
  const imageUrls = input.edits.flatMap((edit) => {
    const image = edit.value;
    const previous = fields.get(edit.id)?.value;
    return typeof image !== "string" &&
      !Array.isArray(image) &&
      typeof previous !== "string" &&
      !Array.isArray(previous) &&
      image.url !== previous?.url
      ? [image.url]
      : [];
  });
  const media = imageUrls.length
    ? await tx.media.findMany({ where: { url: { in: imageUrls } }, select: { url: true } })
    : [];
  const mediaUrls = new Set(media.map((item) => item.url));

  for (const edit of input.edits) {
    const field = fields.get(edit.id);
    if (!field || seen.has(edit.id)) throw Error("A homepage field changed. Reload before saving.");
    seen.add(edit.id);
    const source = sources.get(field.recordId)!;
    if (source.id !== home.id && source.version !== edit.version) {
      throw new Conflict("A linked record changed. Reload before saving.");
    }
    const previous = field.value;
    let value: FieldValue = edit.value;
    const type = typeof value === "string" ? "text" : Array.isArray(value) ? "products" : "image";
    if (field.type !== type) throw Error("Invalid value for " + field.label);
    if (Array.isArray(value)) {
      if (value.length > (field.limit ?? 0)) {
        throw Error("Choose no more than " + field.limit + " for " + field.label + ".");
      }
      const available = new Set(field.options?.map((product) => product.id));
      if (value.some((id) => !available.has(id))) {
        throw Error("Choose a product from the published options for " + field.label + ".");
      }
    } else if (
      typeof value !== "string" &&
      typeof previous !== "string" &&
      !Array.isArray(previous)
    ) {
      if (value.url !== previous.url && !mediaUrls.has(value.url))
        throw Error("Choose an uploaded image for " + field.label);
      if (value.url && !value.decorative && !value.alt.trim())
        throw Error("Add alt text for " + field.label);
      value = { ...previous, url: value.url, alt: value.alt, decorative: value.decorative };
    }
    let documents = edited.get(source.id);
    if (!documents) {
      documents = {
        draft: structuredClone(source.draft as Data),
        published: structuredClone((source.published ?? source.draft) as Data),
      };
      edited.set(source.id, documents);
    }
    applyHomepageField(documents.draft, field, value);
    applyHomepageField(documents.published, field, value);
  }

  for (const [id, documents] of edited) {
    const schema = schemas[sources.get(id)!.kind as Kind];
    schema.parse(documents.draft);
    schema.parse(documents.published);
  }
  const homeDraft = structuredClone(home.draft as Data);
  const staged = input.action === "save";
  const homeDocuments = edited.get(home.id);
  const writes: RevisionWrite[] = [];
  delete homeDraft.homepageEditor;

  if (staged) {
    homeDraft.homepageEditor = {
      edits: input.edits,
      preview: Object.fromEntries(
        [...edited].map(([id, documents]) => {
          const preview = { ...documents.draft };
          delete preview.homepageEditor;
          return [id, preview];
        }),
      ),
    };
  } else {
    for (const [id, documents] of edited) {
      if (id !== home.id) writes.push({ id, version: sources.get(id)!.version, ...documents });
    }
    if (homeDocuments) {
      for (const document of [homeDocuments.draft, homeDocuments.published])
        delete document.homepageEditor;
    }
  }

  writes.push({
    id: home.id,
    version: home.version,
    draft: staged ? homeDraft : (homeDocuments?.draft ?? homeDraft),
    published: staged
      ? undefined
      : (homeDocuments?.published ?? (home.published as Data | undefined)),
  });
  await writeRevisions(tx, writes, input.action);
  return home.version + 1;
}

type RevisionWrite = { id: string; version: number; draft: Data; published?: Data };

async function writeRevisions(
  tx: Prisma.TransactionClient,
  writes: RevisionWrite[],
  action: "save" | "publish",
) {
  const values = writes.map(
    ({ id, version, draft, published }) => Prisma.sql`
    (${id}, ${version}::integer, ${draft.name}, ${JSON.stringify(draft)}::jsonb,
      ${published ? JSON.stringify(published) : null}::jsonb)
  `,
  );
  // Update all linked records at their expected revisions in a single round trip.
  const count = await tx.$executeRaw`
    UPDATE "Content" AS content
    SET "title" = changes.title,
        "draft" = changes.draft,
        "published" = COALESCE(changes.published, content."published"),
        "version" = content."version" + 1,
        "updatedAt" = NOW(),
        "publishedAt" = CASE WHEN changes.published IS NULL THEN content."publishedAt" ELSE NOW() END
    FROM (VALUES ${Prisma.join(values)}) AS changes(id, version, title, draft, published)
    WHERE content."id" = changes.id AND content."version" = changes.version AND content."archivedAt" IS NULL
  `;
  if (count !== writes.length)
    throw new Conflict("Another editor changed this content. Reload before saving.");
  await tx.revision.createMany({
    data: writes.map(({ id, version, draft, published }) => ({
      contentId: id,
      version: version + 1,
      action,
      data: (published ?? draft) as Prisma.InputJsonObject,
    })),
  });
}

export function homepageDraftEdits(draft: unknown, groups: HomepageGroup[]): Edit[] {
  const staged = (draft as Data)?.homepageEditor?.edits;
  const validated = homepageRequest.shape.edits.safeParse(staged);
  if (!validated.success) return [];
  const fieldIds = new Set(groups.flatMap((group) => group.fields.map((field) => field.id)));
  return validated.data.filter((edit) => fieldIds.has(edit.id));
}
