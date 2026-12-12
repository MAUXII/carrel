# Changelog

## 0.1.0 — unreleased

The first release of Carrel: a personal career CRM that is fully useful by hand and safe to connect to an assistant you already use.

### Added

- **Today.** Tasks due today and overdue, applications per stage, interviews today and tomorrow, and jobs that need attention. A **Get started** list guides a new account through its first steps and can be hidden.
- **Inbox.** One list for jobs you add with Quick Add, import from JSON, or receive from your assistant. Duplicate links are caught. The posting text is saved as a Job Snapshot and can be read before you decide.
- **Pipeline.** Board and list views with stages you can rename, add, reorder and delete. Cards move by drag and drop, by keyboard or with a Move to menu. Applied always asks for the date you applied and offers a follow-up task.
- **Application workspace.** Notes, Job Snapshot versions, tasks, linked contacts, interviews, documents sent, an activity timeline and a printable interview brief.
- **Calendar.** Agenda, week and month views for interviews, tasks and deadlines; a private ICS feed you can revoke; a single-event `.ics` download.
- **Documents.** Resumes and letters in private storage, up to 50 MB each, with short-lived download links.
- **Companies and contacts**, with search from the command palette (`Ctrl+K`).
- **Assistants.** Scoped, revocable tokens for a REST API and an MCP endpoint: submit jobs to the Inbox and read the Inbox, Pipeline, calendar, contacts and profile. Every write needs your approval in the Inbox. Rate limited and idempotent. See [docs/ASSISTANTS.md](docs/ASSISTANTS.md).
- **Your data.** Full JSON export that imports back without loss, CSV per list, and account deletion that removes every row and file.
- **Landing page and demo.** A public `/demo` with fictional data, no account needed.
- **Self-hosting.** [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) and [docs/FREE_TIER.md](docs/FREE_TIER.md).

### Security

- Row-level security on every user table, tested with pgTAP. No service-role key anywhere in the app.
- Assistant and calendar tokens are stored only as SHA-256 hashes. Assistant calls go through one database function that checks the token and writes only that user's data.
- A job is never marked as applied without your confirmation.

### Known limits

- Email confirmation for anyone other than the project team needs your own SMTP server.
- Assistant scopes for writing applications, contacts, tasks and reading documents can be stored on a token but have no endpoint yet.
