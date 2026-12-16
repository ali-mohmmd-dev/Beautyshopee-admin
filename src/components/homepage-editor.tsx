"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { ImageSelector } from "./image-selector";
import type { ComponentProps } from "react";
import type { FieldValue, HomepageGroup, ProductOption } from "@/lib/homepage-fields";

type Edit = { id: string; version: number; value: FieldValue };

export function HomepageEditor({
  id,
  initialVersion,
  groups,
  versions,
  initialEdits,
  media,
  revisions,
  publishStatus,
  storefrontOrigin,
}: {
  id: string;
  initialVersion: number;
  groups: HomepageGroup[];
  versions: Record<string, number>;
  initialEdits: Edit[];
  media: ComponentProps<typeof ImageSelector>["media"];
  revisions: { version: number; action: string; createdAt: string }[];
  publishStatus?: string;
  storefrontOrigin?: string;
}) {
  const [version, setVersion] = useState(initialVersion);
  const [edits, setEdits] = useState(() => new Map(initialEdits.map((edit) => [edit.id, edit])));
  const [saved, setSaved] = useState(initialEdits.length > 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    publishStatus === "pending"
      ? "Published. The storefront cache will refresh shortly."
      : publishStatus === "1"
        ? "Published to the storefront."
        : "",
  );

  async function save(action: "save" | "publish") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/homepage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, version, edits: [...edits.values()] }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      setVersion(result.version);
      setSaved(true);
      if (action === "publish") {
        window.location.assign(
          window.location.pathname + "?published=" + (result.warning ? "pending" : "1"),
        );
      } else {
        setMessage("Draft saved. Open Preview to check your changes.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save the homepage.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link className="back" href="/content/pages">
        ← Back to pages
      </Link>
      <div className="page-head">
        <div>
          <h1>Homepage</h1>
          <p className="muted">Revision {version}</p>
        </div>
        <div className="actions">
          <a
            className="preview-link"
            href={"/api/preview?id=" + id}
            target="_blank"
            rel="noreferrer"
          >
            Preview ↗
          </a>
          <button
            type="button"
            disabled={busy || !edits.size || saved}
            onClick={() => save("save")}
          >
            Save draft
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || !edits.size}
            onClick={() => save("publish")}
          >
            Publish
          </button>
        </div>
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      <div className="editor panel">
        {groups.map((group, index) => (
          <details key={group.title} className="array-item" open={index === 0 ? true : undefined}>
            <summary>{group.title}</summary>
            <fieldset disabled={busy} aria-label={group.title}>
              <div className="fields">
                {group.fields.map((field) => {
                  const value = edits.get(field.id)?.value ?? field.value;
                  const change = (next: FieldValue) => {
                    setSaved(false);
                    setMessage("");
                    setEdits((previous) => {
                      const updated = new Map(previous);
                      updated.set(field.id, {
                        id: field.id,
                        version: versions[field.recordId]!,
                        value: next,
                      });
                      return updated;
                    });
                  };
                  if (Array.isArray(value)) {
                    return (
                      <HomepageProductPicker
                        key={field.id}
                        label={field.label}
                        options={field.options ?? []}
                        selected={value}
                        limit={field.limit ?? 40}
                        previewOrigin={storefrontOrigin}
                        onChange={change}
                      />
                    );
                  }
                  return typeof value === "string" ? (
                    <label key={field.id}>
                      {field.label}
                      <textarea
                        rows={value.length > 100 ? 3 : 1}
                        value={value}
                        onChange={(event) => change(event.target.value)}
                      />
                    </label>
                  ) : (
                    <fieldset className="wide" key={field.id}>
                      <legend>{field.label}</legend>
                      <ImageSelector
                        value={value}
                        media={media}
                        onChange={change}
                        deferOptions
                        previewOrigin={storefrontOrigin}
                      />
                      <label>
                        Alt text
                        <input
                          value={value.alt}
                          onChange={(event) =>
                            change({ ...value, alt: event.target.value, decorative: false })
                          }
                        />
                      </label>
                    </fieldset>
                  );
                })}
              </div>
            </fieldset>
          </details>
        ))}
        {revisions.length > 0 && (
          <details className="array-item">
            <summary>History</summary>
            {revisions.map((revision) => (
              <p key={revision.version}>
                Revision {revision.version} · {revision.action} · {revision.createdAt.slice(0, 10)}
              </p>
            ))}
          </details>
        )}
      </div>
    </>
  );
}

function HomepageProductPicker({
  label,
  options,
  selected,
  limit,
  previewOrigin,
  onChange,
}: {
  label: string;
  options: ProductOption[];
  selected: string[];
  limit: number;
  previewOrigin?: string;
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const single = limit === 1;
  const selectedIds = new Set(selected);
  const catalog = new Map(options.map((product) => [product.id, product]));
  const categories = [
    ...new Map(
      options.flatMap((product) =>
        product.categories.map((category) => [category.id, category] as const),
      ),
    ).values(),
  ].sort((a, b) => a.title.localeCompare(b.title));
  const search = query.trim().toLowerCase();
  const available = options.filter((product) => {
    if (selectedIds.has(product.id) || !product.title.toLowerCase().includes(search)) return false;
    if (!categoryId) return true;
    return categoryId === "uncategorized"
      ? product.categories.length === 0
      : product.categories.some((category) => category.id === categoryId);
  });
  return (
    <fieldset className="wide kit-product-picker">
      <legend>{label}</legend>
      <button
        className="kit-product-trigger"
        type="button"
        aria-haspopup="dialog"
        ref={openButton}
        onClick={() => {
          dialog.current?.showModal();
          searchInput.current?.focus();
        }}
      >
        {single && selected.length > 0 ? "Change product" : "Add product"}
      </button>
      <dialog
        className="kit-product-dialog"
        ref={dialog}
        aria-labelledby={headingId}
        onClose={() => openButton.current?.focus()}
      >
        <div className="kit-product-dialog-content">
          <div className="kit-product-dialog-header">
            <h2 id={headingId}>{single ? "Choose spotlight product" : "Add kit products"}</h2>
            <button type="button" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          <div className="kit-product-filters">
            <label>
              Search products
              <input
                ref={searchInput}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label>
              Filter by category
              <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
                  </option>
                ))}
                {options.some((product) => product.categories.length === 0) && (
                  <option value="uncategorized">Uncategorized</option>
                )}
              </select>
            </label>
          </div>
          {available.length > 0 ? (
            <ul
              className="kit-product-list kit-product-results"
              aria-label={single ? "Available spotlight products" : "Available kit products"}
            >
              {available.map((product) => (
                <li className="record-row" key={product.id}>
                  <HomepageProductDetails product={product} previewOrigin={previewOrigin} />
                  <button
                    type="button"
                    aria-label={(single ? "Select " : "Add ") + product.title}
                    disabled={!single && selected.length >= limit}
                    onClick={() => {
                      if (single) {
                        onChange([product.id]);
                        dialog.current?.close();
                      } else {
                        onChange([...selected, product.id]);
                        searchInput.current?.focus();
                      }
                    }}
                  >
                    {single ? "Select product" : "Add product"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted" role="status">
              No available products match these filters.
            </p>
          )}
        </div>
      </dialog>
      {selected.length > 0 && (
        <ol
          className="kit-product-list"
          aria-label={single ? "Selected spotlight product" : "Selected kit products"}
        >
          {selected.map((id) => {
            const product = catalog.get(id);
            const title = product?.title ?? "Unavailable product";
            return (
              <li className="record-row" key={id}>
                {product ? (
                  <HomepageProductDetails product={product} previewOrigin={previewOrigin} />
                ) : (
                  <span>{title}</span>
                )}
                <button
                  type="button"
                  aria-label={"Remove " + title}
                  onClick={() => onChange(selected.filter((selectedId) => selectedId !== id))}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </fieldset>
  );
}

function HomepageProductDetails({
  product,
  previewOrigin,
}: {
  product: ProductOption;
  previewOrigin?: string;
}) {
  const image =
    product.image.startsWith("/") && previewOrigin
      ? new URL(product.image, previewOrigin).href
      : product.image;
  return (
    <div className="kit-product-details">
      {image ? (
        <img
          className="image-picker-thumb"
          src={image}
          alt=""
          width={52}
          height={52}
          loading="lazy"
        />
      ) : (
        <span className="image-picker-thumb" aria-hidden="true" />
      )}
      <div className="image-picker-name">
        <strong>{product.title}</strong>
        <small>
          {product.categories.map((category) => category.title).join(", ") || "Uncategorized"}
        </small>
      </div>
    </div>
  );
}
