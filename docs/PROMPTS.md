# CSEC ASTU Website: build prompts

Use one new chat per phase, in Plan mode. Paste one prompt, check the plan, approve, test, commit. Do not start the next phase until the current one passes.

## Schedule

| Date | Phases |
|---|---|
| 30 Dec | 0, 1, start 2 |
| 31 Dec | 2, 3 |
| 1 Jan | 4, 5 |
| 2 Jan | 6, 7 |
| 3 Jan | Fix defects, rehearse, submit. Phase 8 only if everything else passes |

## Phase 0: Rules and checks

```
Read AGENTS.md and docs/SRS.md. Add these standing rules to AGENTS.md:
- Before coding, list the requirement IDs, files and new libraries, then wait.
- Work only on the requested IDs and meet their acceptance criteria.
- After coding, run lint, build and tests, report actual results, and list
  how I can check each acceptance criterion by hand.
- Do not commit or push.
Then run lint and build in both apps, npx prisma generate, and the health
check. Report the results and fix only setup errors.
```

## Phase 1: Public frontend

```
Build the public frontend with clearly labelled placeholder data:
FR-001, FR-003, FR-004 to FR-007, FR-009, FR-010, FR-012, FR-013,
FR-015 to FR-017, FR-021, FR-022, FR-026, FR-030.
Follow Appendix E and design from 360 px. Use types matching the SRS data
dictionary and one service layer, so sample data can be replaced by the API.
Order: layout and navigation, Events, Home, Divisions, Projects, About,
Partner With Us, Contact, Not found. Invent no club facts.
```

## Phase 2: Database, sign-in and first deployment

```
Implement the Prisma schema and first migration from SRS section 6, with the
check constraints added as SQL. Then FR-034, FR-035, FR-037, FR-038, FR-051
and NFR-013 to NFR-015, including the account setup and recovery scripts and
the admin layout with sign-in. Add authorization tests.
Then give me step-by-step deployment to Cloudflare Pages, Render and Neon,
with the environment variables needed (names only). Check that sign-in and
cookies work on the deployed site.
```

## Phase 3: Events from start to finish

```
Implement FR-002, FR-021 to FR-023, FR-039 to FR-041, FR-043 and the
publication part of FR-052: database, API, admin screens and public pages.
Images go to Cloudinary. Publishing is one transaction (NFR-033).
The path in AC-10 must work: sign in, create event, upload photo, save draft,
preview, publish, see it publicly. Add tests for drafts staying private.
```

## Phase 4: Remaining content

```
Reuse the events publishing pattern, one content type at a time, for:
divisions (FR-012 to FR-014), projects (FR-015 to FR-018), timeline
(FR-010, FR-011), achievements and site content (FR-005, FR-007, FR-009,
FR-030, FR-033), and the dashboard (FR-032).
Replace placeholder data with API data. Show me each type working before
starting the next.
```

## Phase 5: Partnership inquiries

```
Implement FR-027 to FR-029, FR-045 and FR-046: validated form, one record
per submission, reference number, honeypot, rate limit, admin list, detail
and status changes. With the API stopped, keep the typed values and show
that nothing was sent.
```

## Phase 6: Fallback and backup

```
First test whether the browser can read a published Google Sheet (OQ-15) and
report the result. Then implement FR-047 to FR-049, FR-052 and FR-053 as in
SRS section 3.20. Include only public fields. Test with the API stopped and
with the Sheet blocked.
```

## Phase 7: Security, testing and handover

```
Check the project against every Must requirement and AC-01 to AC-12. Report
pass, fail or not tested for each, with evidence. Check roles, CSRF, uploads,
secrets, CORS, accessibility and widths of 360, 768 and 1280 px.
Fix failures one at a time. Then complete the README, the administrator
guide, and the database export and restore steps.
```

## Phase 8: Only if time remains (Should items)

```
Implement one feature at a time, in this order: FR-019, FR-020 and FR-008
(people); FR-024 and FR-025 (articles); FR-031 (general inquiry); FR-044;
FR-054 to FR-056; FR-036 and FR-050; FR-042.
```
