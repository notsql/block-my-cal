import type { LegalSection } from "@/components/legal-page";
import { ContactLink, LegalList, proseLink } from "@/components/legal-page";

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    heading: "Who we are",
    body: (
      <p>
        notcal (“we”, “us”) is an interview scheduling service at cal.notdns.me.
        This policy explains what personal data we collect, why, and what you
        can ask us to do with it. We handle personal data in line with
        Singapore’s Personal Data Protection Act 2012 (PDPA). Questions go to{" "}
        <ContactLink />.
      </p>
    ),
  },
  {
    id: "what-we-collect",
    heading: "What we collect",
    body: (
      <LegalList>
        <li>
          <strong>Your account:</strong> your name and email address, and the
          date, time and week settings you choose.
        </li>
        <li>
          <strong>Passwords from before:</strong> notcal no longer uses
          passwords. If your account is older and had one, we may still store a
          hashed form of that password until we remove it, which can happen when
          you sign in with a code, or until you ask us to delete it.
        </li>
        <li>
          <strong>Sign-in codes:</strong> when you sign in by email or verify
          your address, we email you a code. We store only a hashed form of it,
          and it expires after 10 minutes.
        </li>
        <li>
          <strong>Signing in with Google or Microsoft:</strong> if you choose
          to, the name, email address and account ID they send us, and the
          tokens they issue. We never see your Google or Microsoft password.
        </li>
        <li>
          <strong>Google profile pictures from before:</strong> notcal no longer
          adds your Google profile picture to your account. An older account may
          still have a profile picture stored until it is deleted.
        </li>
        <li>
          <strong>Events you run:</strong> event details, the questions you ask
          guests, the email addresses you allow to book, teams, rooms, the hours
          hosts mark as free, and the meetings drafted and sent.
        </li>
        <li>
          <strong>Guests:</strong> the name and email a guest enters, their
          answers to the organiser’s questions, the teams and times they choose,
          and whether they accept or cancel.
        </li>
        <li>
          <strong>Guest email codes:</strong> if an event checks email
          addresses, the address a guest enters before booking and a hashed form
          of the code we send it. The code expires after 10 minutes.
        </li>
        <li>
          <strong>Invitations:</strong> the email addresses an organiser enters
          to invite hosts or guests.
        </li>
        <li>
          <strong>Google connections:</strong> if you connect Google Calendar or
          Google Sheets, or import a Google Form, the access tokens Google
          issues and the permissions you granted. See “Google user data” below.
        </li>
        <li>
          <strong>Microsoft connections:</strong> if you connect Outlook
          Calendar, Microsoft Teams or Microsoft Excel, the access tokens
          Microsoft issues and the permissions you granted. See “Microsoft user
          data” below.
        </li>
        <li>
          <strong>Technical data:</strong> your IP address and browser details,
          kept with your sign-in session and used to limit abuse.
        </li>
      </LegalList>
    ),
  },
  {
    id: "how-we-use-it",
    heading: "How we use it",
    body: (
      <>
        <p>We use personal data only to run notcal:</p>
        <LegalList>
          <li>to sign you in and keep your account secure;</li>
          <li>
            to match guests with the slots their chosen teams can staff, and to
            show organisers and hosts who has booked;
          </li>
          <li>
            to send sign-in codes, invitations, booking confirmations and
            changes by email;
          </li>
          <li>
            to put sent meetings on a connected Google or Outlook calendar, make
            their video calls, and keep a connected Google Sheet or Excel
            workbook up to date;
          </li>
          <li>to prevent abuse, such as guessing codes, and spam.</li>
        </LegalList>
        <p>
          We do not sell personal data, show advertising, or build profiles of
          you.
        </p>
      </>
    ),
  },
  {
    id: "organisers-and-guests",
    heading: "Organisers and guests",
    body: (
      <>
        <p>
          When you book a meeting, the organisers and hosts of that event see
          your name, email, answers and the times you pick. They decide what to
          ask and why, and are responsible for how they use it. For that event’s
          data, we act on the organiser’s behalf.
        </p>
        <p>
          If you have a question about an event you booked, ask its organiser
          first. You can also write to us and we will pass it on or help where
          we can.
        </p>
      </>
    ),
  },
  {
    id: "google-user-data",
    heading: "Google user data",
    body: (
      <>
        <p>
          If you sign in with Google, we receive your name, email address and
          Google account ID. We use them only to create your notcal account and
          sign you in. This gives us no access to your calendar or files. Google
          also sends your profile picture, which we do not use or add to your
          account.
        </p>
        <p>
          Connecting Google is optional and only organisers and hosts can do it.
          We ask for the narrowest access each feature needs:
        </p>
        <LegalList>
          <li>
            <strong>Google Calendar</strong> (calendar.events): to create,
            update and remove the meetings you send, with their hosts and guests
            as attendees. We do not read or change your other events.
          </li>
          <li>
            <strong>Google Sheets</strong> (drive.file): to write an event’s
            guests and meetings to the one spreadsheet you pick or create
            through notcal. We cannot see any other file in your Drive.
          </li>
          <li>
            <strong>Google Forms</strong> (drive.file): to read the title,
            description and questions of a form you pick from your Drive, so you
            can copy them into your event. Your browser reads the form straight
            from Google, and only its title and what you choose to add reach our
            servers. We do not read its responses.
          </li>
        </LegalList>
        <p>
          We store the tokens Google gives us only to sign you in and make these
          changes. We do not use Google user data for advertising or to train AI
          models, and no person reads it unless you ask us to, or security or
          the law requires it.
        </p>
        <p>
          notcal’s use and transfer of information received from Google APIs
          will adhere to the{" "}
          <a
            className={proseLink}
            href="https://developers.google.com/terms/api-services-user-data-policy"
            rel="noopener"
            target="_blank"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <p>
          You can remove notcal’s access at any time from your{" "}
          <a
            className={proseLink}
            href="https://myaccount.google.com/permissions"
            rel="noopener"
            target="_blank"
          >
            Google Account permissions
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: "microsoft-user-data",
    heading: "Microsoft user data",
    body: (
      <>
        <p>
          If you sign in with Microsoft, we receive your name, email address and
          Microsoft account ID. We use them only to create your notcal account
          and sign you in. This gives us no access to your calendar or files.
        </p>
        <p>
          Connecting Microsoft is optional and only organisers can do it. Each
          feature asks for its own access:
        </p>
        <LegalList>
          <li>
            <strong>Outlook Calendar</strong> (Calendars.ReadWrite): to create,
            update and remove the meetings you send, with their hosts and guests
            as attendees. We do not read or change your other events.
          </li>
          <li>
            <strong>Microsoft Teams</strong> (OnlineMeetings.ReadWrite): to make
            the video calls for your meetings.
          </li>
          <li>
            <strong>Microsoft Excel</strong> (Files.ReadWrite): to write an
            event’s guests and meetings to the one workbook you pick or create
            through notcal. Microsoft has no narrower permission for this, so
            the access you grant covers every file in your OneDrive. We use it
            only to check and write to the workbook you chose.
          </li>
          <li>
            <strong>Choosing an existing workbook</strong> (OneDrive.ReadOnly
            for personal accounts, MyFiles.Read for work and school ones): to
            show Microsoft’s own file picker. The files it lists go straight
            from Microsoft to your browser; our servers never receive them.
          </li>
        </LegalList>
        <p>
          Importing a form from its link does not use your Google or Microsoft
          account. Our servers open the public link you paste, as any visitor
          could, to read the form’s title, description and questions. We keep
          only what you choose to add, and do not read its responses.
        </p>
        <p>
          We store the tokens Microsoft gives us only to sign you in and make
          these changes, and never store the one the file picker uses. We do not
          use Microsoft user data for advertising or to train AI models.
        </p>
        <p>
          You can remove notcal’s access at any time from your Microsoft
          account: under{" "}
          <a
            className={proseLink}
            href="https://account.live.com/consent/Manage"
            rel="noopener"
            target="_blank"
          >
            apps and services
          </a>{" "}
          for a personal account, or{" "}
          <a
            className={proseLink}
            href="https://myapps.microsoft.com"
            rel="noopener"
            target="_blank"
          >
            My Apps
          </a>{" "}
          for a work or school one.
        </p>
      </>
    ),
  },
  {
    id: "who-we-share-it-with",
    heading: "Who we share it with",
    body: (
      <>
        <p>
          We use a few service providers to run notcal. They process data only
          on our instructions:
        </p>
        <LegalList>
          <li>Cloudflare, which hosts the app and protects it from abuse;</li>
          <li>Neon, which hosts our database;</li>
          <li>Resend, which delivers our emails;</li>
          <li>
            Google and Microsoft, only if you sign in with them or connect their
            features.
          </li>
        </LegalList>
        <p>
          We may also disclose data where the law requires it, or to protect the
          safety of our users or the service.
        </p>
      </>
    ),
  },
  {
    id: "where-it-is-stored",
    heading: "Where it is stored",
    body: (
      <p>
        Our database is in Singapore. Emails are sent through Resend’s servers
        in Japan, and Cloudflare serves the app from data centres around the
        world. Where data leaves Singapore, we rely on providers bound to
        protect it to a standard comparable to the PDPA.
      </p>
    ),
  },
  {
    id: "cookies",
    heading: "Cookies",
    body: (
      <p>
        We use only the cookies needed to keep you signed in. There are no
        analytics, advertising or tracking cookies. Guests do not need an
        account, so booking sets no sign-in cookie.
      </p>
    ),
  },
  {
    id: "how-long-we-keep-it",
    heading: "How long we keep it",
    body: (
      <LegalList>
        <li>
          Everything entered for an event, including its guests’ details, is
          deleted when the organiser deletes the event.
        </li>
        <li>
          Your account stays until you delete it, which you can do yourself on
          the Account page. Events that only you organise must be handed over to
          another organiser or deleted first. You can also write to{" "}
          <ContactLink /> and we will delete it for you.
        </li>
        <li>Sign-in sessions expire on their own.</li>
        <li>
          Our providers’ backups can hold deleted data for a short time before
          it is overwritten.
        </li>
      </LegalList>
    ),
  },
  {
    id: "security",
    heading: "Security",
    body: (
      <p>
        Traffic to notcal is encrypted, sign-in codes and any older passwords
        are hashed, and access to production data is limited. Sign-in and public
        forms are rate-limited. No system is perfectly secure; if a breach
        affects you, we will tell you and the Personal Data Protection
        Commission as the PDPA requires.
      </p>
    ),
  },
  {
    id: "your-rights",
    heading: "Your rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <LegalList>
          <li>
            tell you what personal data we hold about you and how we have used
            it;
          </li>
          <li>correct data that is wrong;</li>
          <li>delete your data, or withdraw your consent to our using it.</li>
        </LegalList>
        <p>
          Write to <ContactLink />. We will reply within 30 days. If you
          withdraw consent, we may no longer be able to provide the service to
          you. If you are unhappy with our answer, you can complain to the
          Personal Data Protection Commission of Singapore.
        </p>
      </>
    ),
  },
  {
    id: "children",
    heading: "Children",
    body: (
      <p>
        notcal is not meant for children under 13. If you think a child has
        given us personal data, write to us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    heading: "Changes to this policy",
    body: (
      <p>
        We will post any change here and update the date at the top. If a change
        is significant, we will also tell account holders by email before it
        takes effect.
      </p>
    ),
  },
  {
    id: "contact",
    heading: "Contact",
    body: (
      <p>
        For anything about your personal data, write to <ContactLink />.
      </p>
    ),
  },
];
