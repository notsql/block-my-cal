/** @jsxImportSource hono/jsx */
import { colour } from "./theme";

// The cell carries the colour so Outlook, which ignores padding on links, still draws the
// button; the URL follows as plain text for clients that strip links.
export const ActionButton = ({
  href,
  label,
}: {
  href: string;
  label: string;
}) => (
  <>
    <table
      cellPadding="0"
      cellSpacing="0"
      role="presentation"
      style={{ margin: "8px 0 24px" }}
    >
      <tr>
        <td style={{ backgroundColor: colour.cobalt, borderRadius: "8px" }}>
          <a
            href={href}
            style={{
              color: colour.inkOn,
              display: "inline-block",
              fontSize: "14px",
              fontWeight: "500",
              lineHeight: "20px",
              padding: "12px 20px",
              textDecoration: "none",
            }}
          >
            {label}
          </a>
        </td>
      </tr>
    </table>
    <p
      style={{
        color: colour.muted,
        fontSize: "13px",
        lineHeight: "20px",
        margin: "0 0 16px",
      }}
    >
      Or paste this link into your browser:
      <br />
      <a href={href} style={{ color: colour.cobalt, wordBreak: "break-all" }}>
        {href}
      </a>
    </p>
  </>
);
