"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageSelector } from "./image-selector";
import type { ComponentProps } from "react";
import type { FieldValue, HomepageGroup } from "@/lib/homepage-fields";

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
            <fieldset disabled={busy}>
              <legend className="muted">{group.title} text and images</legend>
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
