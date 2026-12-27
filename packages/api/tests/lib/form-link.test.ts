import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readFormLink } from "../../src/lib/form-link";
import {
  entry,
  GOOGLE_SHORT_LINK,
  googleForm,
  googleItem,
  googlePage,
  stubGoogle,
} from "../helpers/google-form";
import {
  ESCAPED_FORM_ADDRESS,
  formError,
  formPage,
  microsoftForm,
  microsoftQuestion,
  SHORT_LINK,
} from "../helpers/microsoft-form";

const BAD_LINK = {
  code: "BAD_REQUEST",
  message:
    "[form] Paste the link people use to fill in the form, from Google Forms or Microsoft Forms.",
};
const GOOGLE_DATA = googleForm([googleItem(0, "From Google", [entry()])]);
const FROM_GOOGLE = { items: [{ label: "From Google" }] };
const FROM_MICROSOFT = { items: [{ label: "From Microsoft" }] };

describe("readFormLink", () => {
  let internet: ReturnType<typeof stubGoogle>;

  beforeEach(() => {
    internet = stubGoogle(GOOGLE_DATA);
    internet.serveForm(
      microsoftForm([microsoftQuestion("TextField", "From Microsoft")])
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    "https://forms.gle/AbC123xyZ9",
    "https://forms.gle/AbC123xyZ9?x=1",
    "https://docs.google.com/forms/d/e/form-1/viewform",
    "https://docs.google.com/forms/d/e/form-1/viewform?usp=sf_link",
    "https://docs.google.com/forms/d/e/form-1/",
    "https://docs.google.com/forms/d/e/form-1",
    "https://docs.google.com/forms/d/form-1/viewform",
    "https://docs.google.com/forms/d/form-1/",
    "https://docs.google.com/forms/d/form-1",
    "https://docs.google.com/forms/d/form-1?usp=sharing",
    "https://docs.google.com/forms/u/0/d/e/form-1/viewform",
    "https://docs.google.com/forms/u/12/d/form-1/viewform",
    "https://docs.google.com/a/example.org/forms/d/e/form-1/viewform",
    "https://docs.google.com/a/example.org/forms/d/form-1",
  ])("reads a Google form at %s", async (link) => {
    internet.answer(link, () => googlePage(GOOGLE_DATA));

    expect(await readFormLink(link)).toMatchObject(FROM_GOOGLE);
    expect(internet.urls()).toEqual([link]);
  });

  it.each([
    "forms.gle/AbC123xyZ9",
    "docs.google.com/forms/d/e/form-1/viewform",
  ])("reads a Google form at %s, without https://", async (link) => {
    expect(await readFormLink(link)).toMatchObject(FROM_GOOGLE);
    expect(internet.urls()[0]).toBe(`https://${link}`);
  });

  it.each([
    SHORT_LINK,
    "forms.office.com/r/AbC123xyZ9",
    "https://forms.office.com/Pages/ResponsePage.aspx?id=form-1",
  ])("reads a Microsoft form at %s", async (link) => {
    internet.answer(
      "https://forms.office.com/Pages/ResponsePage.aspx?id=form-1",
      () => formPage(ESCAPED_FORM_ADDRESS)
    );

    expect(await readFormLink(link)).toMatchObject(FROM_MICROSOFT);
  });

  it("passes on what each service's form says when it can't be read", async () => {
    internet.answer(GOOGLE_SHORT_LINK, () => new Response("", { status: 404 }));
    internet.answer(SHORT_LINK, () => formError("5003", 403));

    await expect(readFormLink(GOOGLE_SHORT_LINK)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(readFormLink(SHORT_LINK)).rejects.toMatchObject({
      code: "CONFLICT",
      message:
        "[form] This form is closed, so Microsoft won't show its questions. Reopen it, then try again.",
    });
  });

  it.each([
    "",
    "not a link",
    "https://example.com/forms/d/e/form-1/viewform",
    "http://forms.gle/AbC123xyZ9",
    "http://docs.google.com/forms/d/e/form-1/viewform",
    "ftp://docs.google.com/forms/d/e/form-1/viewform",
    "https://forms.gle:8443/AbC123xyZ9",
    "docs.google.com:8443/forms/d/e/form-1/viewform",
    "https://ada@forms.gle/AbC123xyZ9",
    "https://ada:secret@docs.google.com/forms/d/e/form-1/viewform",
    "https://docs.google.com@example.com/forms/d/e/form-1/viewform",
    "https://docs.google.com.example.com/forms/d/e/form-1/viewform",
    "https://evil.docs.google.com/forms/d/e/form-1/viewform",
    "https://evil.forms.gle/AbC123xyZ9",
    "https://127.0.0.1/forms/d/e/form-1/viewform",
    "https://forms.gle",
    "https://forms.gle/",
    "https://forms.gle/AbC123xyZ9/more",
    "https://docs.google.com/",
    "https://docs.google.com/forms",
    "https://docs.google.com/forms/d/",
    "https://docs.google.com/forms/d/form-1/edit",
    "https://docs.google.com/forms/d/form-1/edit?usp=sharing",
    "https://docs.google.com/forms/d/e/form-1/closedform",
    "https://docs.google.com/forms/d/e/form-1/viewform/more",
    "https://docs.google.com/forms/d/e/form-1/formResponse",
    "https://docs.google.com/forms/u/ada/d/e/form-1/viewform",
    "https://docs.google.com/document/d/form-1/viewform",
    "https://docs.google.com/spreadsheets/d/form-1",
    "https://docs.google.com/other/forms/d/e/form-1/viewform",
    "https://drive.google.com/forms/d/e/form-1/viewform",
    "http://forms.office.com/r/AbC123xyZ9",
    "https://forms.office.com/x/AbC123xyZ9",
    "https://forms.office.com/Pages/DesignPageV2.aspx?id=form-1",
  ])("refuses %j, with nothing fetched", async (link) => {
    await expect(readFormLink(link)).rejects.toMatchObject(BAD_LINK);
    expect(internet.fetchMock).not.toHaveBeenCalled();
  });
});
