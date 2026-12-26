import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { PrivacyNote } from "@/components/booking/privacy-note";

import { renderWithRouter } from "../../render-with-router";

it.each([
  [true, "see your name, email, answers and the times you pick"],
  [false, "see your name, email and the times you pick"],
])("says what is seen when questions asked is %s", async (asked, seen) => {
  renderWithRouter(
    <PrivacyNote eventName="Recruitment" hasQuestions={asked} />
  );

  const note = await screen.findByText(seen, { exact: false });
  expect(note.textContent).toBe(
    `The organisers and hosts of Recruitment ${seen}, and use them only to arrange your meeting. Everything you enter here is deleted when the organiser deletes the event.`
  );
});
