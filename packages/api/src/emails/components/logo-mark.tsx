/** @jsxImportSource hono/jsx */
import { colour } from "./theme";

// The app's ink tile with its two slots, one open and one blocked out, drawn with table
// cells because Gmail and Outlook drop SVG.
export const LogoMark = () => (
  <table
    cellPadding="0"
    cellSpacing="0"
    role="presentation"
    style={{
      backgroundColor: colour.ink,
      borderCollapse: "separate",
      borderRadius: "6px",
      height: "24px",
      width: "24px",
    }}
  >
    <tr>
      <td style={{ padding: "6px" }}>
        <div
          style={{
            backgroundColor: "#717377",
            borderRadius: "1.5px",
            fontSize: "0",
            height: "4px",
            lineHeight: "4px",
          }}
        >
          &nbsp;
        </div>
        <div
          style={{
            backgroundColor: colour.paper,
            borderRadius: "2px",
            fontSize: "0",
            height: "6px",
            lineHeight: "6px",
            marginTop: "2px",
          }}
        >
          &nbsp;
        </div>
      </td>
    </tr>
  </table>
);
