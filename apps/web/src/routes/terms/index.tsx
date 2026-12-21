import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";

import { TERMS_SECTIONS } from "./-components/terms-sections";

const TermsPage = () => (
  <LegalPage
    sections={TERMS_SECTIONS}
    summary="The rules for using notcal, whether you run an event, sit on a panel or book a meeting."
    title="Terms of service"
    updated="21/12/2026"
  />
);

export const Route = createFileRoute("/terms/")({
  head: () => ({ meta: [{ title: "Terms of service · notcal" }] }),
  component: TermsPage,
});
