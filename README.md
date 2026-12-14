# Invite Tracker

A responsive invitation and family RSVP organizer hosted on GitHub Pages. Firestore stores
shared data and Firebase Authentication protects the host dashboard.

## Run locally

Requires Node 24+. Install locked dependencies before the first run.

```sh
npm ci --ignore-scripts
npm run dev
```

Open http://127.0.0.1:5173. Without Firebase configuration the app runs in **Preview mode**. Sample
data and changes stay in this browser’s local storage. Demo links will not share responses across
browsers. Use “Try a sample family RSVP” or “Host dashboard” to explore. Demo records are never
automatically uploaded into Firebase.

```sh
npm run check
npm test
```

## Connect Firebase (before sending real invitations)

1. Create a Firebase project on the Spark plan and register a Web app. Analytics is unnecessary.
   Copy the web configuration into `firebase-config.js`, replacing `null` with the config object.
   This browser configuration is public by design; it is not an administrator credential. Never add
   service-account credentials to this repository.
2. Create a **Cloud Firestore Standard** database in production mode. Choose an appropriate US
   region. Open Firestore → Rules and publish the complete contents of `firestore.rules`. Do not use
   test-mode rules.
3. Enable **Email/Password** in Authentication → Sign-in method. Create your account under
   Authentication → Users → Add user. Use **Forgot password?** on the dashboard to request a reset.
4. Copy the User UID from Authentication → Users. In Firestore → Data, create the collection
   `hosts` and use that exact UID as the document ID. Add a boolean field named `enabled` set to
   `true`. The rules grant access by document existence. Delete the document to revoke access.
   Sign in on the host dashboard with your email and password.
5. Open the host dashboard to create or select a celebration. Open each existing event once
   after updating the rules and site to populate guest details on older invitations.
6. Add a test family. Open its link in a separate private browser window and submit an RSVP. Refresh
   the dashboard and confirm the response. Verify that guest access cannot list invitations or read
   contacts. Test your host sign-out as well.
7. Add real family contacts and use **Email draft → Copy subject / Copy message**. Send through your
   email account, then mark the invitation **Sent**. The checkbox is a manual record, not a delivery
   receipt.

Firebase documentation: https://firebase.google.com/docs/web/setup and
https://firebase.google.com/docs/firestore/security/rules-fields

## Publish with GitHub Pages

Create a public GitHub repository, connect it as the Git remote, and push the project to its `main`
branch. In repository Settings → Pages → Build and deployment, select **GitHub Actions**. The
included workflow checks the code and publishes the static site and browser libraries. The site supports
repository subpaths, so no base-path edits are needed.

Connect Firebase and publish its rules before distributing live links. With `firebaseConfig = null`,
the published website remains a demo. Do not email links containing localhost: use the deployed
site’s dashboard to generate production invitation links.

## Data and access model

- `hosts/{uid}`: administrator allowlist, created only through Firebase Console or trusted
  administration.
- `contacts/{randomId}`: family contact names and email addresses. Host-only access. Reusable across
  events.
- `events/{eventId}`: host-only event details and a Firestore timestamp `closesAt`.
- `events/{eventId}/invites/{randomToken}`: guest event details, family greeting, contact reference, RSVP, notes, and
  manual sent flag. No email address. Guest links carry a cryptographically random 192-bit token in
  the URL fragment. A person with that link can read and update that family’s response until the
  deadline; forwarding the link forwards that access. Guests cannot list invitations or change
  names, contact references, or sent flags. No guest account needed.

Rules enforce response types, nonnegative integer counts (maximum 10 in each category), a nonzero
attending headcount, zero guests for a decline, 2,000-character notes, server timestamps, and the
RSVP deadline. Host accounts have management access. The website has no analytics, sets a
no-referrer policy, and never puts guest data in the Git repository. The public home page has no event details.
Host previews require a signed-in host. Each guest link reads one invitation directly from
Firestore. Removing the invitation revokes future access. A forwarded link grants the same access.
After editing event details in the Firebase console, refresh the event in the host dashboard
to update copies on existing invitations. Keep real event details out of source files.

The dashboard uses explicit refresh, not a permanent live listener. New celebration creates a fresh
event; “Invite saved family” reuses contacts without copying previous RSVPs. Event times currently
use America/New_York and support same-day birthday parties. The deadline closes at midnight Eastern
after the selected RSVP date. Names, addresses, and notes are escaped before rendering.

## Scope and verification

Includes invitation and directions, personalized RSVP/update, host email/password sign-in, family creation,
prepared email copying, sent tracking, status filters, totals, notes, event creation, and contact
reuse. Use **Remove invitation** to revoke one event link and delete that RSVP and notes. The saved
contact can be invited again with a new link. **Manage contacts** includes families without
invitations. Editing a name updates linked greetings across events. Deleting a contact removes its
address book entry and leaves existing invitation names, links and RSVPs intact. Automatic email sending is not included. Existing event details can be edited in Firestore Console
for now.

Automated tests cover response validation, totals, production URL paths, email details, ordinal
dates, and Eastern deadline conversion. Firebase permissions and authentication require validation
against your configured project before launch; they have not been exercised against a live Firebase
backend in the unconfigured demo.

## Contact import, attendance and calendars

**Import Contacts** previews a UTF-8 comma-separated file with Name and Email headers.
Existing and repeated emails are skipped without regard to case. Import up to 400 new contacts
per file (2 MB). Use the saved family selector to invite them to an event.

**Export attendance PDF** fetches fresh responses for the selected celebration, regardless of
dashboard filters. It includes all free-text notes from attending families, so review before sharing.
The file is generated locally in the browser.

**Add to calendar** downloads an iCalendar file after acceptance. Times use the event's Eastern
time zone. The file contains the event and location, without personal RSVP links or guest notes.
