import Link from "next/link";

/** Extra link in the admin sidebar. */
export function FollowUpsNavLink() {
  return (
    <Link
      href="/admin/follow-ups"
      style={{ display: "block", padding: "6px 0", fontWeight: 600, color: "var(--theme-elevation-800)", textDecoration: "none" }}
    >
      📞 Follow-ups
    </Link>
  );
}
