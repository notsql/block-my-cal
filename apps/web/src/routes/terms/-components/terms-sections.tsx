import { Link } from "@tanstack/react-router";

import type { LegalSection } from "@/components/legal-page";
import { ContactLink, LegalList, proseLink } from "@/components/legal-page";

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "agreeing",
    heading: "Agreeing to these terms",
    body: (
      <>
        <p>
          These terms govern your use of notcal (“we”, “us”), the interview
          scheduling service at cal.notdns.me. By creating an account, or by
          booking through an event link, you agree to them. If you use notcal
          for an organisation, you confirm you may accept these terms for it.
        </p>
        <p>
          Our{" "}
          <Link className={proseLink} to="/privacy">
            privacy policy
          </Link>{" "}
          explains how we handle personal data and forms part of these terms.
        </p>
      </>
    ),
  },
  {
    id: "the-service",
    heading: "The service",
    body: (
      <p>
        notcal lets organisers run recruitment events: hosts mark when they are
        free, guests choose from slots their teams can staff, and organisers
        send the meetings. We may change, add or remove features as the product
        develops.
      </p>
    ),
  },
  {
    id: "your-account",
    heading: "Your account",
    body: (
      <LegalList>
        <li>You must be at least 13 to create an account.</li>
        <li>Give your real name and an email address you control.</li>
        <li>
          Keep access to your email and your sign-in codes to yourself. You are
          responsible for what happens under your account.
        </li>
        <li>
          Tell us at <ContactLink /> if you think someone else has used it.
        </li>
      </LegalList>
    ),
  },
  {
    id: "running-an-event",
    heading: "Running an event",
    body: (
      <>
        <p>
          Organisers and hosts are responsible for the events they run. You
          must:
        </p>
        <LegalList>
          <li>
            have a lawful reason to collect the guest details your event asks
            for, and use them only to arrange its meetings;
          </li>
          <li>
            invite only people who expect to hear from you about the event;
          </li>
          <li>
            make sure event names, descriptions and messages are accurate and
            lawful.
          </li>
        </LegalList>
      </>
    ),
  },
  {
    id: "acceptable-use",
    heading: "Acceptable use",
    body: (
      <>
        <p>Do not use notcal to:</p>
        <LegalList>
          <li>break the law or anyone else’s rights;</li>
          <li>send spam or unwanted messages;</li>
          <li>impersonate a person or organisation;</li>
          <li>upload malicious code, or probe or break our security;</li>
          <li>
            overload the service, scrape it, or access it by automated means
            other than its own pages;
          </li>
          <li>resell or rebrand the service without our written consent.</li>
        </LegalList>
      </>
    ),
  },
  {
    id: "your-content",
    heading: "Your content",
    body: (
      <p>
        What you enter into notcal stays yours. You allow us to store, copy and
        process it only as needed to run the service for you, including sending
        it to services you connect. You confirm you have the right to give us
        what you enter.
      </p>
    ),
  },
  {
    id: "google-services",
    heading: "Google services",
    body: (
      <p>
        Connecting Google Calendar or Google Sheets is optional. Google’s own
        terms apply to your Google account, and we are not responsible for
        Google’s services being available. Removing notcal’s access stops
        further changes to your calendar or sheet; it does not undo the ones
        already made.
      </p>
    ),
  },
  {
    id: "availability",
    heading: "Availability",
    body: (
      <p>
        notcal is in early development. We aim to keep it running but cannot
        promise it will be uninterrupted or free of errors. Keep your own record
        of anything you cannot afford to lose; connecting a Google Sheet keeps
        one for you.
      </p>
    ),
  },
  {
    id: "ending",
    heading: "Ending your use",
    body: (
      <p>
        You can stop using notcal at any time and ask us to delete your account
        at <ContactLink />. We may suspend or close an account that breaks these
        terms or puts other users or the service at risk. Where we can, we will
        tell you first and give you the chance to export your data.
      </p>
    ),
  },
  {
    id: "no-liability",
    heading: "No liability",
    body: (
      <>
        <p>
          You use notcal at your own risk. It is provided “as is” and “as
          available”, without warranties of any kind. By using it, you
          acknowledge and agree that notcal and its developer are not liable for
          any loss or damage arising from your use of it, or from being unable
          to use it, including lost data, missed or double-booked meetings, and
          lost opportunities.
        </p>
        <p>
          We do not take part in, and are not responsible for, the interviews or
          meetings arranged through notcal. This applies to the fullest extent
          the law allows; nothing here excludes liability that cannot be
          excluded by law, such as for death or personal injury caused by
          negligence, or for fraud.
        </p>
      </>
    ),
  },
  {
    id: "governing-law",
    heading: "Governing law",
    body: (
      <p>
        These terms are governed by the laws of Singapore. The courts of
        Singapore have exclusive jurisdiction over any dispute arising from
        them.
      </p>
    ),
  },
  {
    id: "changes",
    heading: "Changes to these terms",
    body: (
      <p>
        We will post any change here and update the date at the top. If a change
        is significant, we will tell account holders by email before it takes
        effect. Using notcal after that means you accept the new terms.
      </p>
    ),
  },
  {
    id: "contact",
    heading: "Contact",
    body: (
      <p>
        Questions about these terms go to <ContactLink />.
      </p>
    ),
  },
];
