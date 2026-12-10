"use client";

import { useDocumentInfo } from "@payloadcms/ui";

const btn: React.CSSProperties = {
  display: "inline-block",
  padding: "7px 14px",
  marginRight: 8,
  borderRadius: 999,
  border: "1px solid var(--theme-elevation-250)",
  background: "var(--theme-elevation-50)",
  color: "var(--theme-elevation-800)",
  fontSize: 13,
  fontWeight: 600,
  textDecoration: "none",
};

const href = (id: string | number) => `/api/photos/admin-open/${encodeURIComponent(String(id))}`;

/** "Open couple's dashboard" on a photo gallery's admin page: to scan faces and sort photos from the admin's own computer. */
export function PhotoGalleryLinksField() {
  const { id } = useDocumentInfo();
  if (!id) return null;
  return (
    <div style={{ margin: "4px 0 24px", padding: 16, borderRadius: 12, border: "1px solid var(--theme-elevation-150)" }}>
      <a href={href(id)} target="_blank" rel="noopener noreferrer" style={btn}>🖼 Open couple&apos;s dashboard</a>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--theme-elevation-500)" }}>
        Opens the couple&apos;s gallery dashboard in this browser with full access, so you can manage photos, scan faces (People tab)
        and sort them for the couple. Anything you change, the couple sees too.
      </p>
    </div>
  );
}

export function PhotoGalleryLinksCell({ rowData }: { rowData?: { id?: string | number } }) {
  if (!rowData?.id) return null;
  return (
    <a href={href(rowData.id)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ fontWeight: 600 }}>
      Dashboard
    </a>
  );
}
