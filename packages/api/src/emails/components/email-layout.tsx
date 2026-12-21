/** @jsxImportSource hono/jsx */
import type { MeetingTime } from "../meeting-time";
import { ActionButton } from "./action-button";
import { LogoMark } from "./logo-mark";
import { MeetingSlot } from "./meeting-slot";
import { colour, fontStack } from "./theme";

export interface EmailParts {
  link?: { href: string; label: string };
  // A labelled list of names, such as a panel's guests.
  list?: { items: string[]; label: string };
  // Drawn as a slot after the first paragraph.
  meeting?: MeetingTime;
  paragraphs: string[];
  subject: string;
}

const paragraphStyle = {
  color: colour.ink,
  fontSize: "15px",
  lineHeight: "24px",
  margin: "0 0 16px",
};

const Paragraphs = ({ lines }: { lines: string[] }) => (
  <>
    {lines.map((line) => (
      <p key={line} style={paragraphStyle}>
        {line}
      </p>
    ))}
  </>
);

const NameList = ({ list }: { list: { items: string[]; label: string } }) => (
  <table
    cellPadding="0"
    cellSpacing="0"
    role="presentation"
    style={{ margin: "8px 0 24px", width: "100%" }}
  >
    <tr>
      <td
        style={{
          color: colour.muted,
          fontSize: "13px",
          lineHeight: "20px",
          paddingBottom: "8px",
        }}
      >
        {list.label}
      </td>
    </tr>
    {list.items.map((item) => (
      <tr key={item}>
        <td
          style={{
            borderTop: `1px solid ${colour.gridLine}`,
            color: colour.ink,
            fontSize: "15px",
            lineHeight: "24px",
            padding: "8px 0",
          }}
        >
          {item}
        </td>
      </tr>
    ))}
  </table>
);

// One column on mist: the notcal header, the message, then a quiet footer. Tables and
// inline styles throughout, because that is all Gmail and Outlook reliably keep.
export const EmailLayout = ({ parts }: { parts: EmailParts }) => {
  const [lead, ...rest] = parts.paragraphs;

  return (
    <html lang="en-GB">
      <head>
        <meta content="text/html; charset=UTF-8" httpEquiv="Content-Type" />
        <meta content="width=device-width, initial-scale=1" name="viewport" />
        <meta content="light" name="color-scheme" />
        <meta content="light" name="supported-color-schemes" />
        <title>{parts.subject}</title>
      </head>
      <body
        style={{
          backgroundColor: colour.mist,
          fontFamily: fontStack,
          margin: "0",
          padding: "0",
        }}
      >
        <div
          style={{
            display: "none",
            maxHeight: "0",
            opacity: "0",
            overflow: "hidden",
          }}
        >
          {lead}
        </div>
        <table
          cellPadding="0"
          cellSpacing="0"
          role="presentation"
          style={{ backgroundColor: colour.mist, width: "100%" }}
        >
          <tr>
            <td align="center" style={{ padding: "32px 16px" }}>
              <table
                cellPadding="0"
                cellSpacing="0"
                role="presentation"
                style={{ maxWidth: "560px", width: "100%" }}
              >
                <tr>
                  <td
                    style={{
                      backgroundColor: colour.paper,
                      border: `1px solid ${colour.border}`,
                      borderRadius: "10px",
                    }}
                  >
                    <table
                      cellPadding="0"
                      cellSpacing="0"
                      role="presentation"
                      style={{ width: "100%" }}
                    >
                      <tr>
                        <td
                          style={{
                            borderBottom: `1px solid ${colour.gridLine}`,
                            padding: "20px 32px",
                          }}
                        >
                          <table
                            cellPadding="0"
                            cellSpacing="0"
                            role="presentation"
                          >
                            <tr>
                              <td style={{ verticalAlign: "middle" }}>
                                <LogoMark />
                              </td>
                              <td
                                style={{
                                  color: colour.ink,
                                  fontSize: "16px",
                                  fontWeight: "600",
                                  letterSpacing: "-0.02em",
                                  lineHeight: "24px",
                                  paddingLeft: "10px",
                                  verticalAlign: "middle",
                                }}
                              >
                                notcal
                              </td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                      <tr>
                        <td style={{ padding: "32px 32px 16px" }}>
                          <h1
                            style={{
                              color: colour.ink,
                              fontSize: "22px",
                              fontWeight: "600",
                              letterSpacing: "-0.025em",
                              lineHeight: "28px",
                              margin: "0 0 16px",
                            }}
                          >
                            {parts.subject}
                          </h1>
                          {lead === undefined ? null : (
                            <Paragraphs lines={[lead]} />
                          )}
                          {parts.meeting ? (
                            <MeetingSlot time={parts.meeting} />
                          ) : null}
                          {parts.list ? <NameList list={parts.list} /> : null}
                          <Paragraphs lines={rest} />
                          {parts.link ? (
                            <ActionButton
                              href={parts.link.href}
                              label={parts.link.label}
                            />
                          ) : null}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      color: colour.muted,
                      fontSize: "12px",
                      lineHeight: "18px",
                      padding: "20px 32px 0",
                    }}
                  >
                    Sent by notcal for the event's organisers. Reply to this
                    email to reach them.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  );
};
