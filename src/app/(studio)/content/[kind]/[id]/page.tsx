import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { kinds, emptyRecord, emptyVariant, type Kind } from "@/lib/model";
import { Editor } from "@/components/editor";
import { HomepageEditor } from "@/components/homepage-editor";
import { homepageDraftEdits, loadHomepage } from "@/lib/homepage-content";
import { homepageGroups } from "@/lib/homepage-fields";
export default async function Edit({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ published?: string }>;
}) {
  const { kind, id } = await params;
  if (!kinds.includes(kind as Kind)) notFound();
  const record =
    id === "new"
      ? null
      : await db.content.findUnique({
          where: { id },
          include: { revisions: { orderBy: { version: "desc" }, take: 15 } },
        });
  if (id !== "new" && (!record || record.kind !== kind)) notFound();
  if (record?.kind === "pages" && record.slug === "home") {
    const [{ home, records, products }, media, query] = await Promise.all([
      loadHomepage(),
      db.media.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
      searchParams,
    ]);
    const groups = homepageGroups(home, records, products);
    return (
      <HomepageEditor
        id={home.id}
        initialVersion={home.version}
        groups={groups}
        versions={Object.fromEntries([home, ...records].map(({ id, version }) => [id, version]))}
        initialEdits={homepageDraftEdits(home.draft, groups)}
        media={media}
        revisions={record.revisions.map(({ version, action, createdAt }) => ({
          version,
          action,
          createdAt: createdAt.toISOString(),
        }))}
        publishStatus={query.published}
        storefrontOrigin={process.env.STOREFRONT_URL}
      />
    );
  }
  const [references, media] = await Promise.all([
    db.content.findMany({
      where: {
        kind: {
          in: ["brands", "companies", "categories", "concerns", "products"],
        },
        archivedAt: null,
      },
      select: { id: true, title: true, kind: true, draft: true },
      orderBy: { title: "asc" },
    }),
    db.media.findMany({ orderBy: { createdAt: "desc" }, take: 300 }),
  ]);
  const initialData = emptyRecord(kind as Kind);
  if (!record && kind === "products") {
    initialData.variants = [
      { ...emptyVariant, sku: "BS-" + randomBytes(8).toString("hex").toUpperCase() },
    ];
  }
  return (
    <Editor
      kind={kind as Kind}
      recordId={record?.id ?? null}
      initialVersion={record?.version ?? 0}
      initialData={(record?.draft ?? initialData) as Record<string, unknown>}
      published={Boolean(record?.published)}
      references={JSON.parse(JSON.stringify(references))}
      media={JSON.parse(JSON.stringify(media))}
      revisions={JSON.parse(JSON.stringify(record?.revisions ?? []))}
    />
  );
}
