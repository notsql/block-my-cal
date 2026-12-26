import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";
import { publicPageHead } from "@/lib/page-head";

import { PRIVACY_SECTIONS } from "./-components/privacy-sections";

const SUMMARY =
  "What notcal collects, why, who sees it, and how to have it corrected or deleted.";

const PrivacyPage = () => (
  <LegalPage
    sections={PRIVACY_SECTIONS}
    summary={SUMMARY}
    title="Privacy policy"
    updated="26/12/2026"
  />
);

export const Route = createFileRoute("/privacy/")({
  head: () =>
    publicPageHead({
      title: "Privacy policy · notcal",
      description: SUMMARY,
      path: "/privacy",
    }),
  component: PrivacyPage,
});
