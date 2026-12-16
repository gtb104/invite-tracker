# Invite Tracker

[Host dashboard](https://gtb104.github.io/invite-tracker/#host) ·
[Public landing page](https://gtb104.github.io/invite-tracker/) ·
[Firebase console](https://console.firebase.google.com/project/invite-tracker-b5329/overview) ·
[Deployments](https://github.com/gtb104/invite-tracker/actions/workflows/pages.yml)

Invite Tracker uses **one invitation per family per event**. A contact is reusable across
celebrations. Each invitation has its own private link, RSVP, headcount, and notes.

## How the pieces fit together

Vite builds the Svelte 5 and TypeScript app. GitHub Pages serves the same HTML, CSS, and JavaScript to everyone. The browser reads the
part of the URL after `#` to decide what to display. It talks directly to Firebase, so there
is no application server to run in production.

```mermaid
flowchart LR
    Pages[GitHub Pages] -->|Static files| Host[Host browser]
    Pages -->|Static files| Guest[Guest browser]
    Host -->|Email and password| Auth[Firebase Authentication]
    Auth -->|Signed-in identity| Host
    Host <-->|Manage events, contacts and invitations| DB[(Cloud Firestore)]
    Host -.->|Personal link sent by email| Guest
    Guest <-->|Read one invitation and update its RSVP| DB
```

| URL fragment | What opens | Who can use it |
| --- | --- | --- |
| None | Generic landing page with no event details | Anyone |
| `#host` | Sign-in form, then the dashboard | Hosts |
| `#event/{eventId}` | Preview of the event without a family RSVP | Hosts |
| `#invite/{eventId}/{token}` | Personalized invitation and RSVP | Anyone with that family’s link |

## From contact to RSVP

1. **Save a contact.** Entering a new family on the dashboard creates both a contact and an
   invitation. **Import Contacts** saves contacts only. Choose a saved family to invite it to
   the selected celebration.
2. **Create the family link.** The browser generates a random 192-bit token and uses it as the
   invitation document ID. It copies the guest-facing event fields and greeting into that
   document. The email address stays in the private contact record.
3. **Send the invitation.** The dashboard prepares the subject and message. Copy them into
   your email app and mark **Sent** manually. The link uses the current page’s address, so
   prepare real invitations from the [live dashboard](https://gtb104.github.io/invite-tracker/#host).
4. **Collect the response.** The family opens the link without signing in. The RSVP updates
   the same invitation each time. Acceptances require at least one guest, with up to 10 adults
   and 10 children. Declines record zero guests. The optional notes field accepts 2,000 characters.
5. **Check attendance.** **Refresh responses** fetches the latest RSVPs. The dashboard counts
   attending families separately from individual guests. It does not subscribe to live updates.

## What Firestore stores

| Document path | Contents and access |
| --- | --- |
| `hosts/{uid}` | Grants dashboard access to the matching Firebase Authentication user. |
| `contacts/{contactId}` | Reusable family name and email. Only hosts can read or change contacts. |
| `events/{eventId}` | Host-only source of event details, including the RSVP cutoff `closesAt`. |
| `events/{eventId}/invites/{token}` | Family greeting, contact ID, event details, sent flag, response, counts, notes, and response timestamp. |

[Firestore rules](firestore.rules) enforce access and validate guest writes. The
[Firebase web configuration](src/lib/firebase-config.ts) identifies the project and is public.

- **Host access** depends on the existence of `hosts/{uid}`. Signing in alone is insufficient.
  Delete the host document to revoke access. Setting an `enabled` field to false has no effect.
- **Family access** travels with the link. Forwarding it lets the recipient read the invitation
  and existing notes. Guests can change only the RSVP fields and timestamp before the cutoff.
  The invitation stays readable after the deadline.
- **Deadlines** use midnight in `America/New_York` immediately after the selected RSVP date.
  Firestore checks server time against the parent event’s `closesAt`. The form uses the copy
  on the invitation. Events currently start and end on the same day.

### What happens when something changes

| Change | Effect |
| --- | --- |
| Edit an event in Firestore | Open or refresh that event in the dashboard. `invites(event)` updates stale guest copies without replacing responses or links. If the deadline changes, update both `deadline` and `closesAt`. |
| Edit a contact | The name updates on linked invitations across events. Email changes stay in the contact record. |
| Delete a contact | Existing invitations, greetings, links, and responses remain. |
| Remove an invitation | The link stops working and its RSVP and notes are deleted. The saved contact and other events remain. Inviting the family again creates a new link. |

## Files in and out

All three file operations run in the browser.

- **Import Contacts** previews a UTF-8 CSV with `Name` and `Email` columns. It skips invalid
  rows and duplicate emails, ignoring case. The limit is 400 new contacts and 2 MB per file.
- **Export attendance PDF** fetches fresh responses for the whole selected event, regardless
  of the current filter. It includes confirmed counts and **all notes from attending families**.
  Review the notes before sharing the report with a venue.
- **Add to calendar** appears after acceptance. The downloaded `.ics` file converts Eastern
  event times to UTC and includes the location. It omits the family link and guest notes.

## Where to make changes

| File | Responsibility |
| --- | --- |
| [index.html](index.html) and [styles.css](styles.css) | Page shell, responsive layouts, and cake animation. |
| [App.svelte](src/App.svelte) and [routes.ts](src/lib/routes.ts) | Route changes, guest access and host previews. Existing emailed links keep their original hash format. |
| [Guest.svelte](src/components/Guest.svelte) and [RSVPForm.svelte](src/components/RSVPForm.svelte) | Invitation card, RSVP updates and calendar downloads. |
| [Host.svelte](src/components/Host.svelte) and [Dashboard.svelte](src/components/Dashboard.svelte) | Host access, event selection, family list and management dialogs. |
| [types.ts](src/lib/types.ts) | Shared data shapes for events, families and responses. |
| [data.ts](src/lib/data.ts) | Firebase sign-in, Firestore reads and writes, and invitation synchronization. |
| [model.ts](src/lib/model.ts) | Guest-facing fields, RSVP validation, totals, email wording, links, and Eastern time calculations. |
| [files.ts](src/lib/files.ts) | CSV parsing with Papa Parse, PDF layout with pdfmake, and calendar generation. |
| [firestore.rules](firestore.rules) | Database permissions and server-side RSVP validation. Keep limits aligned with the form and model. |
| [tests](tests) | Node tests for the model, contact parsing, report content, and calendar output. |

## Local development and deployment

Use Node 24.12 or later in the Node 24 series to match the Firebase SDK requirements. Run `npm ci --ignore-scripts` after checkout or a lockfile
change, then `npm run dev`. Vite serves the site at
[127.0.0.1:5173](http://127.0.0.1:5173/). Run `npm run check` and `npm test` before pushing.

**Localhost uses the same Firebase project as the live site.** Changes made through the
local dashboard or RSVP form affect live records. For isolated checks, run `npm test`.
The [fictional event](tests/fixtures.mjs) stays in the test suite and is excluded from Pages.
Keep real guest lists, invitation links, and party details out of the public repository.

The website and database rules have separate release paths.

- **Website.** A push to `main` or a manual run starts the [Pages workflow](.github/workflows/pages.yml).
  It installs locked dependencies, runs Svelte and TypeScript checks and tests, then builds
  and deploys `dist/`. [Vite](vite.config.ts) generates relative URLs so the app works under
  `/invite-tracker/`. Run `npm run build` followed by `npm run preview` to inspect the build.
- **Database rules.** Publish changes to [firestore.rules](firestore.rules) separately in
  [Firestore → Rules](https://console.firebase.google.com/project/invite-tracker-b5329/firestore/rules).
  Pushing to GitHub leaves the live rules unchanged.

After access changes, test a family link in a signed-out private window. Verify that a direct
event preview stays private, a submitted RSVP appears after a dashboard refresh, and a removed
invitation no longer opens.
