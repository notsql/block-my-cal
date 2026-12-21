import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";

import { PRIVACY_SECTIONS } from "./-components/privacy-sections";

const PrivacyPage = () => (
  <LegalPage
    sections={PRIVACY_SECTIONS}
    summary="What notcal collects, why, who sees it, and how to have it corrected or deleted."
    title="Privacy policy"
    updated="21/12/2026"
  />
);

export const Route = createFileRoute("/privacy/")({
  head: () => ({ meta: [{ title: "Privacy policy · notcal" }] }),
  component: PrivacyPage,
});
