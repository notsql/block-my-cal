import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";
import { publicPageHead } from "@/lib/page-head";

import { TERMS_SECTIONS } from "./-components/terms-sections";

const SUMMARY =
  "The rules for using notcal, whether you run an event, sit on a panel or book a meeting.";

const TermsPage = () => (
  <LegalPage
    sections={TERMS_SECTIONS}
    summary={SUMMARY}
    title="Terms of service"
    updated="21/12/2026"
  />
);

export const Route = createFileRoute("/terms/")({
  head: () =>
    publicPageHead({
      title: "Terms of service · notcal",
      description: SUMMARY,
      path: "/terms",
    }),
  component: TermsPage,
});
