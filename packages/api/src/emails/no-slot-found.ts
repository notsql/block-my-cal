import type { Email } from "./email";
import { composeEmail } from "./email";

// `link` is null once the event has stopped taking choices: the guest can only wait for the
// organiser then.
export const noSlotFoundEmail = (unplaced: {
  eventName: string;
  link: string | null;
  replyTo: string;
  to: string;
}): Email => {
  const subject = `No time found for ${unplaced.eventName}`;
  const missed = `None of the times you chose for ${unplaced.eventName} could be booked.`;

  if (unplaced.link === null) {
    return composeEmail({
      to: unplaced.to,
      replyTo: unplaced.replyTo,
      subject,
      paragraphs: [
        missed,
        "Choices have closed, so the organiser will be in touch. Reply to this email to reach them.",
      ],
    });
  }

  return composeEmail({
    to: unplaced.to,
    replyTo: unplaced.replyTo,
    subject,
    paragraphs: [
      missed,
      "Please choose new times. Keep this email: the link is how you change or cancel your booking.",
    ],
    link: { label: "Choose new times", href: unplaced.link },
  });
};
