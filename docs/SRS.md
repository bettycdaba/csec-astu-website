<img src="media/fb592b238148862f02d5d5fa8843231d8a0156e8.png"
title="CSEC ASTU logo" style="width:1.77083in;height:1.77083in"
alt="Official CSEC ASTU logo" />

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>SOFTWARE REQUIREMENTS SPECIFICATION</strong></p>
<p><strong>CSEC ASTU</strong></p>
<p>Portfolio Website</p>
<p>Computer Science and Engineering Club (CSEC)</p>
<p>Adama Science and Technology University</p>
<p>csec-astu.org</p></td>
</tr>
</tbody>
</table>

**Version 0.2 (Improved Draft) \| For team review \| 29 December 2026**

Not formally approved. Contains proposals and open questions.

Document Control and Revision History

Table of Contents

1\. Introduction 5

1.1 Purpose 5

1.2 Scope 5

1.3 Intended Audience 6

1.4 Definitions and Acronyms 6

1.5 References 7

2\. Overall Description 8

2.1 Product Perspective 8

2.2 Product Functions 8

2.3 User Classes and Characteristics 8

2.4 Operating Environment 9

2.5 Design and Implementation Constraints 9

2.6 Assumptions and Dependencies 10

3\. System Features and Functional Requirements 11

3.1 Public Website (common behaviour) 11

3.2 Homepage 12

3.3 About and History 13

3.4 Divisions 14

3.5 Projects and Case Studies 14

3.6 Our People 15

3.7 Events 16

3.8 Insights and Updates 17

3.9 Partner With Us 17

3.10 Contact Us 18

3.11 Admin Dashboard 19

3.12 Authentication and Authorization 19

3.13 Content Management 21

3.14 Media Management 23

3.15 Inquiry Management 23

3.16 Backup and Fallback 24

3.17 Public content retrieval flow 25

3.18 Administrator publishing workflow 26

3.19 Authentication and authorization flow 27

3.20 Fallback design and its limits 27

4\. External Interface Requirements 29

4.1 User Interface 29

4.2 Software Interfaces 29

4.3 API Interfaces 29

4.4 Communication Interfaces 30

5\. Non-Functional Requirements 31

5.1 Performance 31

5.2 Reliability 31

5.3 Usability 31

5.4 Security 32

5.5 Compatibility 32

5.6 Accessibility 32

5.7 Maintainability 32

5.8 Availability 33

5.9 Scalability 33

5.10 Data integrity 33

5.11 Backup and recovery 33

5.12 Mobile responsiveness 33

6\. Database and Data Requirements 34

6.1 Why PostgreSQL, and the role of Prisma 34

6.2 Model changes from v0.1 34

6.3 Entity relationship diagrams 34

6.4 Relationships and referential integrity 37

6.5 Data dictionary 38

6.6 Data handling rules 48

7\. Business Rules 49

8\. Use Cases and Use Case Descriptions 50

9\. Architecture, Constraints and Dependencies 56

9.1 High-level architecture 56

9.2 Free-plan limitations (from official pages, 29 December 2026) 56

9.3 Database and image hosting options 57

9.4 Configuration and secrets 57

9.5 Risks 57

10\. Acceptance Criteria 58

10.1 Competition deliverables and later enhancements 58

11\. Requirements Traceability Matrix 59

11.1 Functional requirements 59

11.2 Objective coverage 60

11.3 Non-functional requirements 61

12\. Appendices 62

Appendix A. Open questions 62

Appendix B. Assumptions requiring approval 62

Appendix C. Decisions 63

Appendix D. Conflicts and gaps in the supplied requirements 63

Appendix E. Visual design system 63

Appendix F. Implementation roadmap to 3 January 2027 64

Appendix H. Revision summary (v0.1 to v0.2) 65

Appendix G. Review sign-off 65

# 1. Introduction

## 1.1 Purpose

This Software Requirements Specification (SRS) defines what the CSEC
ASTU Portfolio Website must do, the qualities it must have and the
constraints under which it is built. It is the shared reference for
design, implementation, testing and review.

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>Document status: DRAFT FOR TEAM REVIEW</strong></p>
<p>This draft is not approved and is not implementation-ready until the
team has resolved the open questions (Appendix A) and accepted or
changed the proposals (Appendix C).</p>
<p><strong>The challenge brief has not been attached.</strong>
Organizational facts come from the project instructions that quote it
and must be checked against the brief. The logo image has been supplied
and is used on the cover.</p>
<p><strong>Version 0.2</strong> confirms the TypeScript, React, Express,
PostgreSQL and Prisma stack and the competition deadline of <strong>3
January 2027</strong>. Changes are listed in Appendix H.</p></td>
</tr>
</tbody>
</table>

### Status labels used in this document

| **Label**  | **Meaning**                                                                                 |
|------------|---------------------------------------------------------------------------------------------|
| Confirmed  | Supplied by the project instructions or challenge brief. Public claims still need evidence. |
| Proposed   | A decision recommended by this draft that needs team approval.                              |
| Assumption | Believed true for planning; the design changes if it is false.                              |
| Open       | Not yet known or decided.                                                                   |

## 1.2 Scope

The product is a public portfolio website for the Computing and Software
Engineering Club (CSEC) of Adama Science and Technology University
(ASTU), intended for the domain csec-astu.org, with a private content
management system (CMS). It communicates the club’s history,
capabilities, projects, achievements, people, activities and partnership
potential.

### Project objectives

| **ID** | **Objective**                                                        |
|--------|----------------------------------------------------------------------|
| OBJ-01 | Establish a professional online identity for CSEC ASTU.              |
| OBJ-02 | Present the club’s history and development.                          |
| OBJ-03 | Demonstrate the technical capabilities of its divisions.             |
| OBJ-04 | Showcase real software projects and their contributions.             |
| OBJ-05 | Present verified achievements and competition participation.         |
| OBJ-06 | Highlight selected members and alumni, with permission.              |
| OBJ-07 | Present past, recent and upcoming events.                            |
| OBJ-08 | Publish technical articles, project stories and club updates.        |
| OBJ-09 | Provide a professional partnership inquiry experience.               |
| OBJ-10 | Provide an administrative content management system.                 |
| OBJ-11 | Keep public content accessible when the main backend is unavailable. |

### Release scope (MoSCoW)

| **Class**             | **Contents**                                                                                                                                                                                                                |
|-----------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Must: competition MVP | Homepage; About and history; Divisions; Projects and case studies; Events; Contact and partnership inquiry; administrator authentication; essential CMS; image upload; draft and preview; publishing; public fallback.      |
| Should                | Selected members and alumni; Insights and updates; advanced media library; expanded inquiry management (notes, filters, general inquiry form); additional administrator management (invitation, password recovery screens). |
| Could                 | Advanced animations, extra visual enhancements, nonessential administrative features, further CMS improvements such as version history and scheduled publishing.                                                            |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>Priority demonstration</strong></p>
<p><strong>Sign in → Create event → Upload photo → Preview → Publish →
Verify the public event.</strong> Build and rehearse this path first
(UC-11, AC-10).</p></td>
</tr>
</tbody>
</table>

### Out of scope

- Public user accounts or public administrator registration.

- Likes, comments, followers or other social features.

- An achievement scoreboard.

- A complete directory of all current and past members.

- Payments, event ticketing and in-site event registration.

- Automated email notifications, unless a free service is selected,
  verified and configured (see OQ-10).

## 1.3 Intended Audience

| **Reader**            | **Use of this document**                                                |
|-----------------------|-------------------------------------------------------------------------|
| Development team      | Build to the requirements and data model.                               |
| Testers               | Derive test cases from acceptance criteria and the traceability matrix. |
| CSEC leadership       | Verify facts, approve priorities and resolve open questions.            |
| Competition reviewers | Understand scope and engineering decisions.                             |

The website’s own audience is technology companies, potential industry
partners, recruiters and employers, the university community, current
and former members, and other technology communities.

## 1.4 Definitions and Acronyms

| **Term**           | **Definition**                                                                                                        |
|--------------------|-----------------------------------------------------------------------------------------------------------------------|
| CSEC               | Computer Science and Engineering Club.                                                                                 |
| ASTU               | Adama Science and Technology University.                                                                              |
| ETCPC / ICPC       | ETCPC: described in the brief as Ethiopia’s ICPC pathway contest. ICPC: International Collegiate Programming Contest. |
| CMS                | Content management system.                                                                                            |
| CRUD               | Create, read, update, delete.                                                                                         |
| RBAC               | Role-based access control.                                                                                            |
| API                | Application programming interface.                                                                                    |
| CDN                | Content delivery network.                                                                                             |
| Published snapshot | A copy containing only published, public fields, used for backup and fallback.                                        |
| Cold start         | Delay while a sleeping free service wakes.                                                                            |
| LCP / CLS / INP    | Core Web Vitals: loading, layout stability and interaction responsiveness.                                            |

## 1.5 References

| **Ref** | **Source**                                                                                                | **Note**                                               |
|---------|-----------------------------------------------------------------------------------------------------------|--------------------------------------------------------|
| R1      | CSEC ASTU challenge brief                                                                                 | Primary source of truth. Not attached to this draft.   |
| R2      | Project instructions for this SRS                                                                         | Source of the confirmed facts and decisions used here. |
| R3      | Render, “Deploy for Free”, render.com/docs/free                                                           | Official; accessed 29 December 2026.                   |
| R4      | Neon pricing, neon.com/pricing                                                                            | Official; accessed 29 December 2026.                   |
| R7      | Cloudinary pricing and billing documentation, cloudinary.com/pricing and /documentation/billing_and_plans | Official; accessed 29 December 2026.                   |
| R8      | Cloudflare Pages limits, developers.cloudflare.com/pages/platform/limits                                  | Official; accessed 29 December 2026.                   |
| R9      | Google Sheets API usage limits, developers.google.com/sheets/api/limits                                   | Official; accessed 29 December 2026.                   |
| R10     | CSEC ASTU Website SRS v0.1                                                                                | Baseline for this revision.                            |
| R5      | W3C Web Content Accessibility Guidelines (WCAG) 2.2                                                       | Accessibility target.                                  |
| R6      | Official CSEC logo (PNG, 361 × 361 px) and gallery photographs                                            | Logo supplied; photographs not supplied.               |

# 2. Overall Description

## 2.1 Product Perspective

The website is a new, self-contained web product. A static public
application and administrator interface are delivered from a static
host. A REST API manages data, authentication and publishing. A backup
chain keeps published content readable when the API is unavailable.

<img src="media/81a0ad65d5b7e7c542fb184b7dbd06871d426d27.png"
title="System context diagram" style="width:6.5625in;height:2.97917in"
alt="System context diagram" />

Figure 1. System context diagram

## 2.2 Product Functions

| **Area**              | **Functions**                                                             | **Priority** |
|-----------------------|---------------------------------------------------------------------------|--------------|
| Public content        | Homepage, About and history, Divisions, Projects, Events, Contact details | Must         |
| People and publishing | Our People, Insights and Updates, advanced case studies                   | Should       |
| Partnership           | Partnership page, inquiry form, inquiry review                            | Must         |
| Administration        | Sign-in, essential CMS, image upload, preview and publish, accounts       | Must         |
| Resilience            | API, then Google Sheets, then bundled JSON                                | Must         |
| Enhancements          | Extra visual effects and animation                                        | Could        |

## 2.3 User Classes and Characteristics

| **Actor**             | **Characteristics**                                                                      | **Permissions**                                                                                                     |
|-----------------------|------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| Public Visitor        | No account; often on a phone; may be evaluating the club for partnership or recruitment. | Read published content; submit inquiries; view contact details.                                                     |
| Content Administrator | Approved person, not necessarily technical.                                              | Sign in; manage, preview, publish and hide content; manage media; review inquiries.                                 |
| Super Administrator   | Trusted person responsible for access.                                                   | All Content Administrator permissions plus account invitation, roles, activation, deactivation and access settings. |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>Proposed operational arrangement</strong></p>
<p>Three administrators at launch, expandable to five, subject to CSEC
approval. The software does not hard-code this number. At least one
active Super Administrator must always exist; two are
recommended.</p></td>
</tr>
</tbody>
</table>

### Permission matrix

| **Capability**                      | **Visitor** | **Content Admin** | **Super Admin** |
|-------------------------------------|-------------|-------------------|-----------------|
| View published content              | Yes         | Yes               | Yes             |
| Submit inquiry                      | Yes         | Yes               | Yes             |
| View drafts and preview             | No          | Yes               | Yes             |
| Create, edit, publish, hide content | No          | Yes               | Yes             |
| Manage media                        | No          | Yes               | Yes             |
| Read and update inquiries           | No          | Yes               | Yes             |
| Permanently delete inquiries        | No          | No                | Yes             |
| Manage accounts and roles           | No          | No                | Yes             |

## 2.4 Operating Environment

| **Element**      | **Environment**                                                                                                            | **Status** |
|------------------|----------------------------------------------------------------------------------------------------------------------------|------------|
| Client           | Current and previous major versions of Chrome, Edge, Firefox and Safari; Android Chrome and iOS Safari; widths from 360 px | Proposed   |
| Frontend         | React, TypeScript, Tailwind CSS, HTML5; mobile-first                                                                       | Confirmed  |
| Static hosting   | Cloudflare Pages                                                                                                           | Proposed   |
| API              | Node.js (supported LTS), Express, TypeScript; REST                                                                         | Confirmed  |
| API hosting      | Render free web service                                                                                                    | Proposed   |
| Database         | PostgreSQL, accessed through Prisma ORM with SQL                                                                           | Confirmed  |
| Database hosting | Neon Free plan                                                                                                             | Proposed   |
| Images           | Cloudinary Free                                                                                                            | Proposed   |
| Content fallback | Google Sheets and bundled JSON                                                                                             | Proposed   |
| Version control  | Git and GitHub                                                                                                             | Confirmed  |
| Tools            | Postman (API testing), Visual Studio Code                                                                                  | Confirmed  |

## 2.5 Design and Implementation Constraints

- Zero running cost, excluding domain renewal.

- The official CSEC logo must be used unaltered.

- Render’s local filesystem must not hold any data that needs to survive
  a restart or deployment.

- No invented facts, people, results, events or project technologies.

- No stock or AI-generated photograph may be presented as a real CSEC
  member or event.

- Personal information and photographs require recorded permission.

- Competition deadline: 3 January 2027, five days after the date of this
  draft.

- Frontend and backend are written in TypeScript.

- No third-party free plan is assumed to be permanent or unlimited.

## 2.6 Assumptions and Dependencies

Assumptions are listed with their impact in Appendix B. The product
depends on Cloudflare, Render, the selected database and image services,
Google Sheets, GitHub, the domain registrar, and CSEC supplying verified
content.

# 3. System Features and Functional Requirements

Priorities: **Must** is required for the competition release; **Should**
is expected if Must items are complete and stable; **Could** is optional
and must not reduce reliability.

## 3.1 Public Website (common behaviour)

### FR-001 Site navigation and footer

|                         |                                                                                                                                    |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Provide consistent navigation and footer on every public page.                                                                     |
| **Actor**               | Public Visitor                                                                                                                     |
| **Preconditions**       | None                                                                                                                               |
| **Expected behaviour**  | Show the logo and links to implemented sections; collapse to a menu on small screens; footer holds navigation and contact details. |
| **Priority**            | Must                                                                                                                               |
| **Acceptance criteria** | Every implemented page is reachable in at most two selections; no link leads to an unimplemented section.                          |

### FR-002 Published content only

|                         |                                                                                                                              |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Public views expose only published records and public fields.                                                                |
| **Actor**               | System                                                                                                                       |
| **Preconditions**       | None                                                                                                                         |
| **Expected behaviour**  | Exclude drafts, hidden records, inquiries, accounts and internal notes from pages, API responses and backups.                |
| **Priority**            | Must                                                                                                                         |
| **Acceptance criteria** | Requests for a draft or hidden record by URL or ID return “not found”; inspecting public responses reveals no private field. |

### FR-003 Empty, loading and not-found states

|                         |                                                                                                                  |
|-------------------------|------------------------------------------------------------------------------------------------------------------|
| **Description**         | Handle missing content without fabricating it.                                                                   |
| **Actor**               | Public Visitor                                                                                                   |
| **Preconditions**       | None                                                                                                             |
| **Expected behaviour**  | Show a loading indicator, a section-specific empty message, or a not-found page with a link home.                |
| **Priority**            | Must                                                                                                             |
| **Acceptance criteria** | With no upcoming events the Events view states that none are announced; an unknown URL shows the not-found page. |

## 3.2 Homepage

### FR-004 Hero and identity

|                         |                                                                                                           |
|-------------------------|-----------------------------------------------------------------------------------------------------------|
| **Description**         | Introduce CSEC ASTU at the top of the homepage.                                                           |
| **Actor**               | Public Visitor                                                                                            |
| **Preconditions**       | Approved text and logo exist.                                                                             |
| **Expected behaviour**  | Show heading, short introduction, official logo and primary calls to action (view work; partner with us). |
| **Priority**            | Must                                                                                                      |
| **Acceptance criteria** | At 360 px width the heading and one call to action are visible without horizontal scrolling.              |

### FR-005 Verified impact statistics

|                         |                                                                                                                                                                        |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show admin-managed headline figures.                                                                                                                                   |
| **Actor**               | Public Visitor                                                                                                                                                         |
| **Preconditions**       | The figure is marked verified.                                                                                                                                         |
| **Expected behaviour**  | Display only verified, published statistics with their “as of” date. Supplied candidates: 12th year; more than 140 active members; more than 500 members historically. |
| **Priority**            | Must                                                                                                                                                                   |
| **Acceptance criteria** | An unverified statistic cannot be published; no ranking or scoreboard is shown.                                                                                        |

### FR-006 Homepage sections and order

|                         |                                                                                                                                                                                                                                                 |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Present a clear hierarchy of summaries.                                                                                                                                                                                                         |
| **Actor**               | Public Visitor                                                                                                                                                                                                                                  |
| **Preconditions**       | None                                                                                                                                                                                                                                            |
| **Expected behaviour**  | Order: hero, statistics, history overview, achievements, featured projects, divisions, people, events, partnership call to action, footer. Featured sections show at most 3 items (divisions may show all); empty optional sections are hidden. |
| **Priority**            | Must                                                                                                                                                                                                                                            |
| **Acceptance criteria** | Each shown summary links to its full page; unpublished items never appear.                                                                                                                                                                      |

### FR-007 Featured achievements

|                         |                                                                                               |
|-------------------------|-----------------------------------------------------------------------------------------------|
| **Description**         | Show verified achievements such as ETCPC hosting, ICPC finalists and hackathon wins.          |
| **Actor**               | Public Visitor                                                                                |
| **Preconditions**       | Evidence has been checked.                                                                    |
| **Expected behaviour**  | Show title, description, year where known and optional evidence link.                         |
| **Priority**            | Must                                                                                          |
| **Acceptance criteria** | No achievement appears without verification status; unknown years are omitted, not estimated. |

### FR-008 Featured people stories

|                         |                                                               |
|-------------------------|---------------------------------------------------------------|
| **Description**         | Show a few approved member or alumni stories on the homepage. |
| **Actor**               | Public Visitor                                                |
| **Preconditions**       | Recorded permission exists.                                   |
| **Expected behaviour**  | Show photograph, name, short text and link to the profile.    |
| **Priority**            | Should                                                        |
| **Acceptance criteria** | Withdrawing permission removes the story from the homepage.   |

## 3.3 About and History

### FR-009 About page

|                         |                                                                                    |
|-------------------------|------------------------------------------------------------------------------------|
| **Description**         | Present the organization introduction, mission and vision.                         |
| **Actor**               | Public Visitor                                                                     |
| **Preconditions**       | CSEC has supplied the text.                                                        |
| **Expected behaviour**  | Show each as a separate headed section.                                            |
| **Priority**            | Must                                                                               |
| **Acceptance criteria** | Text is editable by an administrator; no placeholder wording is present at launch. |

### FR-010 Historical timeline

|                         |                                                                                                                   |
|-------------------------|-------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show published timeline entries.                                                                                  |
| **Actor**               | Public Visitor                                                                                                    |
| **Preconditions**       | None                                                                                                              |
| **Expected behaviour**  | Each entry has year, optional exact date, title, description, optional image; ordered by display order.           |
| **Priority**            | Must                                                                                                              |
| **Acceptance criteria** | An entry without an exact date shows only the year; changing display order changes public order after publishing. |

### FR-011 Timeline management

|                         |                                                                                                                          |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage timeline entries.                                                                                                 |
| **Actor**               | Content Administrator, Super Administrator                                                                               |
| **Preconditions**       | Signed in.                                                                                                               |
| **Expected behaviour**  | Add, edit, hide, reorder, preview and publish entries with fields: year, date, title, description, image, order, status. |
| **Priority**            | Must                                                                                                                     |
| **Acceptance criteria** | Missing year, title or description blocks publishing with a field-level message.                                         |

## 3.4 Divisions

### FR-012 Division capability cards

|                         |                                                                                                                         |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Present divisions as interactive cards. Division names and count come from CSEC.                                        |
| **Actor**               | Public Visitor                                                                                                          |
| **Preconditions**       | At least one division is published.                                                                                     |
| **Expected behaviour**  | Card shows name, summary and capability tags; hover and keyboard focus give the same feedback; selection opens details. |
| **Priority**            | Must                                                                                                                    |
| **Acceptance criteria** | Cards can be opened by mouse, touch and keyboard; no information is available on hover only.                            |

### FR-013 Division detail page

|                         |                                                                                                                                           |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Give each division a page.                                                                                                                |
| **Actor**               | Public Visitor                                                                                                                            |
| **Preconditions**       | Division published.                                                                                                                       |
| **Expected behaviour**  | Show description, capabilities, technologies, activities and workshops, approved images and linked published projects; omit empty fields. |
| **Priority**            | Must                                                                                                                                      |
| **Acceptance criteria** | Each published division has a unique URL; linked projects open correctly.                                                                 |

### FR-014 Division management

|                         |                                                                                                                                                         |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage division content.                                                                                                                                |
| **Actor**               | Content Administrator, Super Administrator                                                                                                              |
| **Preconditions**       | Signed in.                                                                                                                                              |
| **Expected behaviour**  | Create, edit, reorder, hide, preview and publish divisions.                                                                                             |
| **Priority**            | Must                                                                                                                                                    |
| **Acceptance criteria** | A new division appears on the public list after publishing without a code change; a division with projects cannot be deleted until they are reassigned. |

## 3.5 Projects and Case Studies

### FR-015 Project portfolio

|                         |                                                                                              |
|-------------------------|----------------------------------------------------------------------------------------------|
| **Description**         | List real projects by CSEC members.                                                          |
| **Actor**               | Public Visitor                                                                               |
| **Preconditions**       | None                                                                                         |
| **Expected behaviour**  | Show title, summary, image, division and technologies; featured items first.                 |
| **Priority**            | Must                                                                                         |
| **Acceptance criteria** | Each card opens its detail page. colleges.astu.edu.et is listed once its facts are verified. |

### FR-016 Project detail

|                         |                                                                                                                                                              |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Present project facts.                                                                                                                                       |
| **Actor**               | Public Visitor                                                                                                                                               |
| **Preconditions**       | Project published.                                                                                                                                           |
| **Expected behaviour**  | Show description, problem, solution, technologies actually used, division, approved contributors, screenshots, demo and repository links, verified outcomes. |
| **Priority**            | Must                                                                                                                                                         |
| **Acceptance criteria** | Empty fields and links are hidden; external links are labelled and open safely.                                                                              |

### FR-017 Case study narrative

|                         |                                                                                                                                                                        |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Explain problem, solution, engineering approach and results.                                                                                                           |
| **Actor**               | Public Visitor                                                                                                                                                         |
| **Preconditions**       | Team-supplied, verified narrative.                                                                                                                                     |
| **Expected behaviour**  | Show structured sections (problem, solution, engineering approach, results) on the project page, with screenshots. Richer diagrams and layouts are later enhancements. |
| **Priority**            | Must                                                                                                                                                                   |
| **Acceptance criteria** | A case study can be published with all four parts; outcomes without verification are not shown.                                                                        |

### FR-018 Project management

|                         |                                                                                                   |
|-------------------------|---------------------------------------------------------------------------------------------------|
| **Description**         | Manage projects and case studies.                                                                 |
| **Actor**               | Content Administrator, Super Administrator                                                        |
| **Preconditions**       | Signed in.                                                                                        |
| **Expected behaviour**  | Create, edit, feature, reorder, hide, preview, publish and delete projects and contributor links. |
| **Priority**            | Must                                                                                              |
| **Acceptance criteria** | Only approved contributors are named publicly; delete requires confirmation.                      |

## 3.6 Our People

### FR-019 Curated profiles

|                         |                                                                                                                                |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show selected members and alumni.                                                                                              |
| **Actor**               | Public Visitor                                                                                                                 |
| **Preconditions**       | Permission recorded.                                                                                                           |
| **Expected behaviour**  | Show name, photograph, role or division, biography, contributions, verified career or academic information and approved links. |
| **Priority**            | Should                                                                                                                         |
| **Acceptance criteria** | The page is presented as a selection, not a full directory; unapproved fields are absent from public data.                     |

### FR-020 Profile management and consent

|                         |                                                                                                                         |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage profiles with permission records.                                                                                |
| **Actor**               | Content Administrator, Super Administrator                                                                              |
| **Preconditions**       | Signed in.                                                                                                              |
| **Expected behaviour**  | Record consent date, who recorded it and permitted items. Block publishing without consent; allow immediate withdrawal. |
| **Priority**            | Should                                                                                                                  |
| **Acceptance criteria** | Publishing without consent fails; withdrawal hides the profile from the API and Sheets backup in the same operation.    |

## 3.7 Events

### FR-021 Event listing and archive

|                         |                                                                                                                                 |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show upcoming, recent and past events.                                                                                          |
| **Actor**               | Public Visitor                                                                                                                  |
| **Preconditions**       | None                                                                                                                            |
| **Expected behaviour**  | Classify by date in East Africa Time (UTC+3). Upcoming: not yet ended; recent: ended within 90 days (Proposed); archive: older. |
| **Priority**            | Must                                                                                                                            |
| **Acceptance criteria** | An event moves out of Upcoming after it ends with no manual edit; upcoming events sort soonest first, past events newest first. |

### FR-022 Event details

|                         |                                                                                                                                                                          |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show event information.                                                                                                                                                  |
| **Actor**               | Public Visitor                                                                                                                                                           |
| **Preconditions**       | Event published.                                                                                                                                                         |
| **Expected behaviour**  | Show title, description, date and time, location or online information, image, status (scheduled, postponed, cancelled, completed) and registration or information link. |
| **Priority**            | Must                                                                                                                                                                     |
| **Acceptance criteria** | Cancelled and postponed events are clearly labelled; a missing link shows no button.                                                                                     |

### FR-023 Event management

|                         |                                                                                                                             |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage events.                                                                                                              |
| **Actor**               | Content Administrator, Super Administrator                                                                                  |
| **Preconditions**       | Signed in.                                                                                                                  |
| **Expected behaviour**  | Create, edit, hide, preview and publish events. Manual order applies only to featured events; lists otherwise sort by date. |
| **Priority**            | Must                                                                                                                        |
| **Acceptance criteria** | End time earlier than start time is rejected. A published event appears on the public Events page and its own URL.          |

## 3.8 Insights and Updates

### FR-024 Article listing and reading

|                         |                                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Publish insights, project stories, recaps, competition experiences and announcements.                                             |
| **Actor**               | Public Visitor                                                                                                                    |
| **Preconditions**       | None                                                                                                                              |
| **Expected behaviour**  | List published articles newest first with cover, title, summary, category, author or team and date; full article has its own URL. |
| **Priority**            | Should                                                                                                                            |
| **Acceptance criteria** | Filtering by category returns only that category; no like, comment or follow controls exist.                                      |

### FR-025 Article management

|                         |                                                                                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage articles.                                                                                                                                                                  |
| **Actor**               | Content Administrator, Super Administrator                                                                                                                                        |
| **Preconditions**       | Signed in.                                                                                                                                                                        |
| **Expected behaviour**  | Fields: title, cover image, summary, full content, category, author or team, publication date, draft or published status. Content uses a restricted rich-text or Markdown format. |
| **Priority**            | Should                                                                                                                                                                            |
| **Acceptance criteria** | Script or unsafe HTML entered in content does not execute on the public page.                                                                                                     |

## 3.9 Partner With Us

### FR-026 Partnership page

|                         |                                                                                                                                           |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Explain collaboration opportunities.                                                                                                      |
| **Actor**               | Public Visitor                                                                                                                            |
| **Preconditions**       | CSEC has approved the offers.                                                                                                             |
| **Expected behaviour**  | Describe event sponsorship, technical workshops, mentorship, technical collaboration, internships, and recruitment and talent engagement. |
| **Priority**            | Must                                                                                                                                      |
| **Acceptance criteria** | All approved types are listed and the inquiry form is reachable from the page; no guaranteed outcome is promised.                         |

### FR-027 Partnership inquiry submission

|                         |                                                                                                                                                                                     |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Collect and store a company inquiry.                                                                                                                                                |
| **Actor**               | Public Visitor                                                                                                                                                                      |
| **Preconditions**       | API reachable.                                                                                                                                                                      |
| **Expected behaviour**  | Required: company name, contact person, official email, collaboration interest, message. Validate on client and server, store with status New, and confirm with a reference number. |
| **Priority**            | Must                                                                                                                                                                                |
| **Acceptance criteria** | Invalid input shows field messages and stores nothing; a valid submission appears in the dashboard; repeated clicks create one record.                                              |

### FR-028 Submission when the backend is slow or down

|                         |                                                                                                                                                                                                             |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Never lose a visitor’s input silently.                                                                                                                                                                      |
| **Actor**               | Public Visitor                                                                                                                                                                                              |
| **Preconditions**       | API asleep or unavailable.                                                                                                                                                                                  |
| **Expected behaviour**  | Show progress during a cold start (wait up to 90 s). On failure keep the typed values, state that the inquiry was not sent and offer the official email address. Never store inquiries in the public Sheet. |
| **Priority**            | Must                                                                                                                                                                                                        |
| **Acceptance criteria** | With the API stopped, no success message appears and the fields stay filled.                                                                                                                                |

### FR-029 Spam protection

|                         |                                                                                                       |
|-------------------------|-------------------------------------------------------------------------------------------------------|
| **Description**         | Limit automated submissions.                                                                          |
| **Actor**               | System                                                                                                |
| **Preconditions**       | None                                                                                                  |
| **Expected behaviour**  | Apply a hidden honeypot field and server rate limit (Proposed: 5 per IP address per hour).            |
| **Priority**            | Must                                                                                                  |
| **Acceptance criteria** | The sixth submission in an hour is refused with a clear message; honeypot submissions are not stored. |

## 3.10 Contact Us

### FR-030 General contact information

|                         |                                                                                                                                        |
|-------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Show official contact details.                                                                                                         |
| **Actor**               | Public Visitor                                                                                                                         |
| **Preconditions**       | CSEC has supplied them.                                                                                                                |
| **Expected behaviour**  | Show email, location and official social links, with an email link for general inquiries, visibly separate from partnership inquiries. |
| **Priority**            | Must                                                                                                                                   |
| **Acceptance criteria** | The page links to Partner With Us for company collaboration; details remain visible during a backend outage.                           |

### FR-031 General inquiry form

|                         |                                                                                                                                |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Offer a form for non-partnership questions.                                                                                    |
| **Actor**               | Public Visitor                                                                                                                 |
| **Preconditions**       | API reachable.                                                                                                                 |
| **Expected behaviour**  | Collect name, email, subject, message; store separately from partnership inquiries with the same validation and spam controls. |
| **Priority**            | Should                                                                                                                         |
| **Acceptance criteria** | General messages are listed under a separate type in the dashboard.                                                            |

## 3.11 Admin Dashboard

### FR-032 Dashboard overview

|                         |                                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Summarise administrative state.                                                                                                   |
| **Actor**               | Content Administrator, Super Administrator                                                                                        |
| **Preconditions**       | Signed in.                                                                                                                        |
| **Expected behaviour**  | Show counts of drafts and new inquiries, last backup synchronisation time and result, and links to all modules permitted by role. |
| **Priority**            | Must                                                                                                                              |
| **Acceptance criteria** | Account management is visible only to a Super Administrator.                                                                      |

### FR-033 Homepage, achievement and site content management

|                         |                                                                                                                                                                          |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Edit homepage text, statistics, achievements, featured selections, About, Partner and Contact content. (The achievements module is Proposed: the module list lacks one.) |
| **Actor**               | Content Administrator, Super Administrator                                                                                                                               |
| **Preconditions**       | Signed in.                                                                                                                                                               |
| **Expected behaviour**  | Edit, reorder, hide, preview and publish these items; set verification status and evidence note.                                                                         |
| **Priority**            | Must                                                                                                                                                                     |
| **Acceptance criteria** | A statistic can be updated and published without redeploying the site.                                                                                                   |

## 3.12 Authentication and Authorization

### FR-034 Administrator sign-in and sign-out

|                         |                                                                                                                       |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------|
| **Description**         | Authenticate individual accounts.                                                                                     |
| **Actor**               | Content Administrator, Super Administrator                                                                            |
| **Preconditions**       | Account active.                                                                                                       |
| **Expected behaviour**  | Verify email and password; create a server-side session; give one generic failure message; sign-out ends the session. |
| **Priority**            | Must                                                                                                                  |
| **Acceptance criteria** | Deactivated or wrong credentials cannot sign in; after sign-out the old cookie is rejected.                           |

### FR-035 No public registration

|                         |                                                                                                                                                               |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Accounts exist only for approved administrators, created by invitation or the setup script.                                                                   |
| **Actor**               | System                                                                                                                                                        |
| **Preconditions**       | None                                                                                                                                                          |
| **Expected behaviour**  | Provide no sign-up page or open registration endpoint. Create the first Super Administrator, and the other MVP accounts, with a setup script run by the team. |
| **Priority**            | Must                                                                                                                                                          |
| **Acceptance criteria** | Calls to create an account without a Super Administrator session or valid invitation are rejected.                                                            |

### FR-036 Administrator invitation

|                         |                                                                                                                                                                                                                                                                                   |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Onboard a new approved administrator. (v0.1 combined this with password reset; recovery is now FR-050.)                                                                                                                                                                           |
| **Actor**               | Super Administrator                                                                                                                                                                                                                                                               |
| **Preconditions**       | Signed in as Super Administrator; email has no account.                                                                                                                                                                                                                           |
| **Expected behaviour**  | Enter name, email and role; the system creates an inactive account and a single-use link expiring in 24 hours (Proposed), stored only as a hash. The link is passed privately; the person sets a password, which activates the account. A new invitation revokes the earlier one. |
| **Priority**            | Should                                                                                                                                                                                                                                                                            |
| **Acceptance criteria** | A used, revoked or expired link fails; the inviter never sees the password; no invitation can target an existing active account.                                                                                                                                                  |

### FR-050 Password recovery

|                         |                                                                                                                                                                                                                                                                                                                       |
|-------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Recover access to an existing account. Separate from invitation.                                                                                                                                                                                                                                                      |
| **Actor**               | Super Administrator; account holder                                                                                                                                                                                                                                                                                   |
| **Preconditions**       | Account exists and is active.                                                                                                                                                                                                                                                                                         |
| **Expected behaviour**  | The holder asks a Super Administrator, who confirms identity and issues a single-use link expiring in 1 hour (Proposed). Setting a new password revokes all sessions of that account. If no Super Administrator can sign in, a documented server-side script is used. Recovery never activates a deactivated account. |
| **Priority**            | Should                                                                                                                                                                                                                                                                                                                |
| **Acceptance criteria** | Reset link works once; earlier sessions are rejected afterwards; a deactivated account stays unable to sign in.                                                                                                                                                                                                       |

### FR-051 Session expiry and revocation

|                         |                                                                                                                           |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Control how long access lasts.                                                                                            |
| **Actor**               | System                                                                                                                    |
| **Preconditions**       | None                                                                                                                      |
| **Expected behaviour**  | Expire sessions after 30 minutes idle or 8 hours total. Revoke on sign-out, deactivation, role change and password reset. |
| **Priority**            | Must                                                                                                                      |
| **Acceptance criteria** | A revoked or expired cookie receives 401 on the next request.                                                             |

### FR-055 Change own password

|                         |                                                                                       |
|-------------------------|---------------------------------------------------------------------------------------|
| **Description**         | Let an administrator change their password.                                           |
| **Actor**               | Content Administrator, Super Administrator                                            |
| **Preconditions**       | Signed in.                                                                            |
| **Expected behaviour**  | Require the current password and a new one meeting the policy; revoke other sessions. |
| **Priority**            | Should                                                                                |
| **Acceptance criteria** | A wrong current password changes nothing.                                             |

### FR-037 Account administration

|                         |                                                                                                                                                        |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Manage roles and status.                                                                                                                               |
| **Actor**               | Super Administrator                                                                                                                                    |
| **Preconditions**       | Signed in.                                                                                                                                             |
| **Expected behaviour**  | List accounts, assign roles, activate and deactivate. In the MVP, approved accounts are created by a setup script. Lifetimes are environment settings. |
| **Priority**            | Must                                                                                                                                                   |
| **Acceptance criteria** | Deactivation ends active sessions; the last active Super Administrator cannot be deactivated or demoted, including by two requests made at once.       |

### FR-038 Server-side authorization

|                         |                                                                                                            |
|-------------------------|------------------------------------------------------------------------------------------------------------|
| **Description**         | Enforce roles on every protected request.                                                                  |
| **Actor**               | System                                                                                                     |
| **Preconditions**       | None                                                                                                       |
| **Expected behaviour**  | Check session, active status and role in the API; interface hiding is not treated as protection.           |
| **Priority**            | Must                                                                                                       |
| **Acceptance criteria** | Direct calls without a session return 401; a Content Administrator calling account endpoints receives 403. |

## 3.13 Content Management

### FR-039 Draft, preview and publish

|                         |                                                                                                                                                          |
|-------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Apply one workflow to all content types.                                                                                                                 |
| **Actor**               | Content Administrator, Super Administrator                                                                                                               |
| **Preconditions**       | Signed in.                                                                                                                                               |
| **Expected behaviour**  | Create draft, edit, preview, publish, public update. Editing a published item keeps the live version until the changes are published.                    |
| **Priority**            | Must                                                                                                                                                     |
| **Acceptance criteria** | Drafts are never public; preview requires sign-in and matches the public layout. Saving a draft of a published item leaves the public version unchanged. |

### FR-052 Publication and backup status

|                         |                                                                                                                                                                                                               |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Report publication and fallback synchronisation as separate results.                                                                                                                                          |
| **Actor**               | Content Administrator, Super Administrator                                                                                                                                                                    |
| **Preconditions**       | Publish, hide or delete requested.                                                                                                                                                                            |
| **Expected behaviour**  | Show “Published” or “Not published”, and separately “Backup updated” or “Backup failed” with time and a Retry action. A backup failure never undoes a committed publication. Offer a “View public page” link. |
| **Priority**            | Must                                                                                                                                                                                                          |
| **Acceptance criteria** | With Google access blocked, publishing succeeds and the screen shows backup failure; Retry succeeds once access returns.                                                                                      |

### FR-040 Hide, unpublish and delete

|                         |                                                                                                                                                              |
|-------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Remove content safely.                                                                                                                                       |
| **Actor**               | Content Administrator, Super Administrator                                                                                                                   |
| **Preconditions**       | Item exists.                                                                                                                                                 |
| **Expected behaviour**  | Hide (unpublish) keeps the record; permanent delete is allowed only for hidden or never-published items, asks for confirmation and warns about linked items. |
| **Priority**            | Must                                                                                                                                                         |
| **Acceptance criteria** | A hidden item disappears from the API at once and from the Sheets backup after a successful sync.                                                            |

### FR-053 Removal from fallback copies

|                         |                                                                                                                                                       |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Propagate hide, unpublish and delete to every copy.                                                                                                   |
| **Actor**               | Content Administrator, Super Administrator                                                                                                            |
| **Preconditions**       | Published item removed.                                                                                                                               |
| **Expected behaviour**  | Immediately exclude from the API, write a new Sheet snapshot, request a frontend rebuild, and show which copies are still out of date (section 3.20). |
| **Priority**            | Must                                                                                                                                                  |
| **Acceptance criteria** | After a successful sync and rebuild, the removed item appears in none of the API, Sheet or bundled JSON.                                              |

### FR-041 Validation, errors and confirmation

|                         |                                                                                                                                       |
|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Give predictable feedback.                                                                                                            |
| **Actor**               | Content Administrator, Super Administrator                                                                                            |
| **Preconditions**       | Signed in.                                                                                                                            |
| **Expected behaviour**  | Show field errors, keep entered data on failure, confirm success, and reject stale saves when another administrator changed the item. |
| **Priority**            | Must                                                                                                                                  |
| **Acceptance criteria** | Two administrators editing one item cannot silently overwrite each other.                                                             |

### FR-042 Content audit information

|                         |                                                           |
|-------------------------|-----------------------------------------------------------|
| **Description**         | Record who changed what.                                  |
| **Actor**               | System                                                    |
| **Preconditions**       | None                                                      |
| **Expected behaviour**  | Store creator, last editor and publisher with timestamps. |
| **Priority**            | Should                                                    |
| **Acceptance criteria** | The edit screen shows last editor and time.               |

## 3.14 Media Management

### FR-043 Image upload and replacement

|                         |                                                                                                                                                                                                |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Upload and replace website photographs.                                                                                                                                                        |
| **Actor**               | Content Administrator, Super Administrator                                                                                                                                                     |
| **Preconditions**       | Signed in.                                                                                                                                                                                     |
| **Expected behaviour**  | Accept JPEG, PNG and WebP up to 5 MB (Proposed); verify file content; require alternative text; store outside Render; generate responsive sizes; strip location metadata from public versions. |
| **Priority**            | Must                                                                                                                                                                                           |
| **Acceptance criteria** | A renamed non-image or oversize file is rejected; upload is available inside the content editor; a replaced image appears publicly only after publishing.                                      |

### FR-044 Media library

|                         |                                                                                                                 |
|-------------------------|-----------------------------------------------------------------------------------------------------------------|
| **Description**         | Find and manage uploaded images.                                                                                |
| **Actor**               | Content Administrator, Super Administrator                                                                      |
| **Preconditions**       | Signed in.                                                                                                      |
| **Expected behaviour**  | List images with alternative text, source or permission note and where used; prevent deletion of images in use. |
| **Priority**            | Should                                                                                                          |
| **Acceptance criteria** | Deleting a used image is blocked and lists its uses.                                                            |

## 3.15 Inquiry Management

### FR-045 Review inquiries

|                         |                                                                                                 |
|-------------------------|-------------------------------------------------------------------------------------------------|
| **Description**         | View and follow up inquiries.                                                                   |
| **Actor**               | Content Administrator, Super Administrator                                                      |
| **Preconditions**       | Signed in.                                                                                      |
| **Expected behaviour**  | List newest first and open details. Filtering by type, status and date is a Should enhancement. |
| **Priority**            | Must                                                                                            |
| **Acceptance criteria** | Inquiry data is unavailable without a signed-in session.                                        |

### FR-046 Inquiry status

|                         |                                                       |
|-------------------------|-------------------------------------------------------|
| **Description**         | Track handling. (Notes are now FR-054.)               |
| **Actor**               | Content Administrator, Super Administrator            |
| **Preconditions**       | Inquiry exists.                                       |
| **Expected behaviour**  | Set New, Under Review, Contacted, Accepted or Closed. |
| **Priority**            | Must                                                  |
| **Acceptance criteria** | Status changes persist after reload.                  |

### FR-054 Internal inquiry notes

|                         |                                                    |
|-------------------------|----------------------------------------------------|
| **Description**         | Record follow-up information.                      |
| **Actor**               | Content Administrator, Super Administrator         |
| **Preconditions**       | Inquiry exists.                                    |
| **Expected behaviour**  | Add notes with author and time.                    |
| **Priority**            | Should                                             |
| **Acceptance criteria** | Notes never appear in public responses or backups. |

### FR-056 Inquiry deletion

|                         |                                                                           |
|-------------------------|---------------------------------------------------------------------------|
| **Description**         | Remove inquiry data on request or after the retention period (OQ-12).     |
| **Actor**               | Super Administrator                                                       |
| **Preconditions**       | Signed in as Super Administrator.                                         |
| **Expected behaviour**  | Delete an inquiry and its notes after confirmation and record the action. |
| **Priority**            | Should                                                                    |
| **Acceptance criteria** | A Content Administrator receives 403.                                     |

## 3.16 Backup and Fallback

### FR-047 Three-level content retrieval

|                         |                                                                                                                                                                                                                                                                                           |
|-------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Retrieve published content in a fixed order.                                                                                                                                                                                                                                              |
| **Actor**               | System                                                                                                                                                                                                                                                                                    |
| **Preconditions**       | None                                                                                                                                                                                                                                                                                      |
| **Expected behaviour**  | Try the API; if it times out (4 s), fails, returns 5xx or returns anything other than valid snapshot JSON (such as a wake-up page), read Google Sheets; if that fails, is invalid or is older than the bundle, use bundled JSON. A valid empty or 404 response does not trigger fallback. |
| **Priority**            | Must                                                                                                                                                                                                                                                                                      |
| **Acceptance criteria** | With the API stopped, public pages render from Sheets; with both blocked, they render from JSON.                                                                                                                                                                                          |

### FR-048 Backup synchronisation

|                         |                                                                                                                                                                                                          |
|-------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Keep the Sheets backup current.                                                                                                                                                                          |
| **Actor**               | System                                                                                                                                                                                                   |
| **Preconditions**       | Publish, hide or unpublish occurred.                                                                                                                                                                     |
| **Expected behaviour**  | After the publication transaction commits, write the full published snapshot to the Sheet in one batch request, record the publication version, time and result, warn on failure and allow manual retry. |
| **Priority**            | Must                                                                                                                                                                                                     |
| **Acceptance criteria** | After publishing, the Sheet matches the public snapshot; a failed sync is visible on the dashboard.                                                                                                      |

### FR-049 Bundled JSON and freshness notice

|                         |                                                                                                                                                                                          |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Description**         | Ship a last-resort copy and tell visitors when data may be old.                                                                                                                          |
| **Actor**               | System                                                                                                                                                                                   |
| **Preconditions**       | None                                                                                                                                                                                     |
| **Expected behaviour**  | Generate JSON from a published snapshot at build time; exclude personal profiles and contributor names (Proposed); show “showing saved content, last updated \[date\]” in fallback mode. |
| **Priority**            | Must                                                                                                                                                                                     |
| **Acceptance criteria** | The build contains no drafts or personal profiles; the notice appears only in fallback mode.                                                                                             |

## 3.17 Public content retrieval flow

<img src="media/89ff572b993924472d47404a7d748d67d27b5296.png"
title="Public content retrieval and fallback flow"
style="width:2.9375in;height:5.20833in"
alt="Public content retrieval and fallback flow" />

Figure 2. Public content retrieval and fallback flow

### How the site stays available when Render is down

The application and bundled JSON are served by Cloudflare Pages, not
Render. The Sheet is read by the browser directly from Google, and
images come from Cloudinary. None of these paths passes through Render.

## 3.18 Administrator publishing workflow

<img src="media/06b701ef7a543ccbb43e2ca531dfcec051a94d1c.png"
title="Administrator content publishing workflow"
style="width:6.5625in;height:4.23958in"
alt="Administrator content publishing workflow" />

Figure 3. Administrator content publishing workflow

Main sequence: sign in, open a content section, create or edit, upload
or select an image, validate, save draft, preview, correct, publish,
serve from the public API, synchronise the fallback, report the result.

## 3.19 Authentication and authorization flow

<img src="media/bd4a7eb569fcf6da605c33fd8dc7d0555f15166e.png"
title="Authentication and authorization flow"
style="width:6.5625in;height:4.19792in"
alt="Authentication and authorization flow" />

Figure 4. Authentication and authorization flow

## 3.20 Fallback design and its limits

| **Question**                       | **Design (Proposed)**                                                                                                                                                                                                                              |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| What is authoritative?             | PostgreSQL. The Sheet and bundled JSON are disposable copies and are never edited by hand.                                                                                                                                                         |
| How does content reach the copies? | The API builds one snapshot from published_data of visible records. It writes the Sheet itself; the frontend build script downloads the same snapshot into the bundle.                                                                             |
| What triggers synchronisation?     | Publish, hide, unpublish, delete of a published item, consent withdrawal and manual Retry. The Sheet write runs in the publishing request with a 10 s limit, because free Render has no dependable background worker.                              |
| Failures                           | Stored in backup_sync with the error, shown on the editor and dashboard, retried by button or with the next publication.                                                                                                                           |
| Detecting an unavailable API       | Network error, 4 s timeout, 5xx or a response that is not valid snapshot JSON.                                                                                                                                                                     |
| Waiting time                       | At most 4 s per remote source. Render states a wake-up takes about one minute, so visitors are not made to wait for it.                                                                                                                            |
| Refreshing the bundle              | A Cloudflare Pages deploy hook is called after publication, at most once every 10 minutes. If the download fails, the build fails and the previous site stays live. A pending rebuild is shown to the administrator and may be triggered manually. |
| Outdated content                   | Every snapshot has a version and generation time. The newer of Sheet and bundle is used, fallback views show “saved content, last updated …”, and upcoming or past event status is calculated in the browser from event dates.                     |
| Sheet layout                       | One snapshot tab with rows (type, id, part number, JSON) plus version and time, so long records are split below the 50,000-character cell limit and written together.                                                                              |
| How the browser reads it           | Published CSV link of the snapshot tab: no key or sign-in. Cross-origin access and update delay must be tested early (OQ-15).                                                                                                                      |

### Effect of removal on each copy

| **Action**         | **Public API**       | **Google Sheet**      | **Bundled JSON**           | **Cloudinary image**                                              |
|--------------------|----------------------|-----------------------|----------------------------|-------------------------------------------------------------------|
| Hide or unpublish  | At once              | After successful sync | After rebuild              | Stays                                                             |
| Delete item        | At once              | After successful sync | After rebuild              | Stays until deleted in the media library                          |
| Delete image       | At once, once unused | After successful sync | After rebuild              | Deleted with CDN invalidation request; browser caches may persist |
| Consent withdrawal | At once              | After successful sync | Profiles are never bundled | Delete on request                                                 |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>What the fallback cannot do</strong></p>
<p>Google Sheets is <strong>not a replacement for PostgreSQL</strong>:
no relations, constraints, transactions across the system, sign-in,
editing or form submission.</p>
<p>During an outage administrators cannot publish or remove content, and
a sleeping API delays urgent removal. The published Sheet can also be
unpublished by hand if something must be withdrawn immediately.</p></td>
</tr>
</tbody>
</table>

# 4. External Interface Requirements

## 4.1 User Interface

The interface follows the visual design system in Appendix E.

| **Screen group** | **Screens**                                                                                                                                      |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Public           | Home, About, Divisions and detail, Our Work and detail, Our People, Events and detail, Insights and article, Partner With Us, Contact, Not found |
| Administrator    | Sign-in, Accept invitation, Dashboard, one list and editor per content type, Preview, Media library, Inquiries, Accounts                         |

## 4.2 Software Interfaces

| **Interface**                   | **Purpose**                                        | **Failure behaviour**                                     |
|---------------------------------|----------------------------------------------------|-----------------------------------------------------------|
| PostgreSQL (through Prisma ORM) | Authoritative records and sessions                 | API returns a service error; public site falls back.      |
| Image service                   | Store, transform, deliver images                   | Upload fails with a message; pages show alternative text. |
| Google Sheets API               | Server writes the snapshot using a service account | Publish succeeds; sync warning shown.                     |
| Published Sheet endpoint        | Browser reads the public snapshot, read-only       | Fall back to JSON.                                        |
| Cloudflare Pages                | Build and serve the frontend                       | Previous deployment stays live.                           |
| GitHub                          | Source control and deployment trigger              | No effect on the running site.                            |

## 4.3 API Interfaces

Proposed REST API using JSON over HTTPS under /api/v1. {type} covers
divisions, projects, people, events, articles, timeline, achievements
and site content.

| **Method and path**                                            | **Purpose**                                        | **Access**                        |
|----------------------------------------------------------------|----------------------------------------------------|-----------------------------------|
| GET /public/snapshot                                           | All published summary content                      | Public                            |
| GET /public/{type}/{slug}                                      | One published item                                 | Public                            |
| POST /inquiries                                                | Submit partnership or general inquiry              | Public, rate limited              |
| POST /auth/login, /auth/logout; GET /auth/me                   | Session                                            | Public login; otherwise signed in |
| GET, POST /admin/{type}; GET, PATCH, DELETE /admin/{type}/{id} | Content CRUD                                       | Administrators                    |
| GET /admin/{type}/{id}/preview                                 | Draft rendered in public layout                    | Administrators                    |
| POST /admin/{type}/{id}/publish, /hide                         | Publishing; returns publication and backup results | Administrators                    |
| POST, GET, PATCH, DELETE /admin/media                          | Media                                              | Administrators                    |
| GET, PATCH /admin/inquiries; POST …/{id}/notes                 | Inquiry handling                                   | Administrators                    |
| DELETE /admin/inquiries/{id}                                   | Permanent removal                                  | Super Administrator               |
| GET, PATCH /admin/users; POST /admin/invitations               | Accounts                                           | Super Administrator               |
| POST /invitations/{token}/accept                               | Set first password                                 | Valid token                       |
| POST /admin/users/{id}/password-reset                          | Issue recovery link                                | Super Administrator               |
| POST /password-resets/{token}                                  | Set new password                                   | Valid token                       |
| POST /auth/password                                            | Change own password                                | Signed in                         |
| POST /admin/backup/sync                                        | Retry backup                                       | Administrators                    |
| GET /health                                                    | Service check; does not query the database         | Public                            |

Inquiry submissions carry a client-generated idempotency key so repeated
sending creates one record.

Errors use standard status codes (400, 401, 403, 404, 409, 429, 500,
503) and a body with a code, a safe message and optional field errors.

## 4.4 Communication Interfaces

- All traffic uses HTTPS.

- **Proposed domains:** csec-astu.org for the site (administration at
  /admin) and api.csec-astu.org for the API, so the session cookie stays
  same-site and is not blocked as a third-party cookie.

- The API allows cross-origin credentials only from the approved site
  origins.

- No email is sent by the system in the current scope. Render’s free web
  services block the common SMTP ports (25, 465, 587), per R3.

# 5. Non-Functional Requirements

Targets reflect the audience: inexpensive phones, mobile data and free
hosting. Numeric targets are **proposed for team approval**. Performance
is measured on the production build with Lighthouse mobile settings,
median of three runs, unless stated.

## 5.1 Performance

| **ID**  | **Requirement**                                                                                                                        | **Verification**                   | **Priority** |
|---------|----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|--------------|
| NFR-001 | Homepage LCP is at most 2.5 s and CLS at most 0.1 under the test profile.                                                              | Lighthouse run                     | Must         |
| NFR-002 | Initial JavaScript for public pages is at most 200 KB compressed; administrator code is loaded only on /admin.                         | Build size report                  | Must         |
| NFR-003 | Content images are delivered in WebP or AVIF where supported, at responsive sizes; card images at most 120 KB and hero at most 250 KB. | Network inspection                 | Must         |
| NFR-004 | Images below the first screen are lazy-loaded and reserve their dimensions.                                                            | Code and network inspection        | Must         |
| NFR-005 | Interactions respond within 200 ms (INP target) on a low-end Android phone.                                                            | Manual test with performance trace | Should       |

## 5.2 Reliability

| **ID**  | **Requirement**                                                                                            | **Verification**                     | **Priority** |
|---------|------------------------------------------------------------------------------------------------------------|--------------------------------------|--------------|
| NFR-006 | All public read pages render with the Render service stopped.                                              | Stop service and run public test set | Must         |
| NFR-007 | Fallback starts no later than 4 s per failed source, so bundled content begins rendering within about 8 s. | Simulated timeouts                   | Must         |
| NFR-008 | No persistent data or uploaded file is stored on Render’s filesystem.                                      | Redeploy and confirm data remains    | Must         |
| NFR-009 | A pg_dump export is stored privately at least weekly and before each schema migration.                     | Export log                           | Must         |

## 5.3 Usability

| **ID**  | **Requirement**                                                                                        | **Verification**  | **Priority** |
|---------|--------------------------------------------------------------------------------------------------------|-------------------|--------------|
| NFR-010 | At least 4 of 5 test users find a project and open the partnership form within 2 minutes without help. | Usability test    | Should       |
| NFR-011 | Forms are usable at 360 px width with labelled fields and touch targets of at least 44 × 44 px.        | Device test       | Must         |
| NFR-012 | A new administrator can create and publish an event within 10 minutes using the written guide.         | Timed walkthrough | Should       |

## 5.4 Security

| **ID**  | **Requirement**                                                                                                                                             | **Verification**                    | **Priority** |
|---------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------|--------------|
| NFR-013 | Passwords are hashed with Argon2id (or bcrypt, cost 12 or more); length 12 to 128 characters. Session and link tokens are random and stored only as hashes. | Code review and database inspection | Must         |
| NFR-014 | Session cookies are HttpOnly, Secure and SameSite=Lax; idle expiry 30 minutes, absolute expiry 8 hours; state-changing requests have CSRF protection.       | Security test                       | Must         |
| NFR-015 | Five failed sign-ins within 15 minutes delay further attempts for that account and address.                                                                 | Automated test                      | Must         |
| NFR-016 | All input is validated on the server against a schema and output is encoded; rich text is sanitised.                                                        | Injection and script tests          | Must         |
| NFR-017 | Uploads are checked by type, size and content; SVG and executable files are refused.                                                                        | Negative upload tests               | Must         |
| NFR-018 | No credential or API key is in source control; secrets are in host environment settings.                                                                    | Repository secret scan              | Must         |
| NFR-019 | Only approved personal data is public; inquiry data is visible to administrators only. Retention period is per OQ-12.                                       | Data exposure review                | Must         |
| NFR-028 | Production API sends security headers (including a Content Security Policy), restricts CORS to approved origins and returns no stack traces.                | Header and error inspection         | Must         |
| NFR-029 | Dependencies have no known high or critical vulnerability at release, or the exception is recorded.                                                         | npm audit review                    | Should       |

## 5.5 Compatibility

| **ID**  | **Requirement**                                                                   | **Verification**          | **Priority** |
|---------|-----------------------------------------------------------------------------------|---------------------------|--------------|
| NFR-020 | Core journeys work in the browsers listed in section 2.4 at 360, 768 and 1280 px. | Cross-browser test matrix | Must         |

## 5.6 Accessibility

| **ID**  | **Requirement**                                                                                                                                                | **Verification**                   | **Priority** |
|---------|----------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|--------------|
| NFR-021 | Public pages meet WCAG 2.2 level AA for contrast (4.5:1 normal text, 3:1 large text and controls).                                                             | Contrast and automated audit       | Must         |
| NFR-022 | All functions work by keyboard with a visible focus state; reduced-motion preference is respected.                                                             | Keyboard walkthrough               | Must         |
| NFR-023 | Informative images have alternative text; fields have programmatic labels; headings and landmarks are semantic. Lighthouse accessibility score is at least 90. | Audit and screen-reader spot check | Must         |

## 5.7 Maintainability

| **ID**  | **Requirement**                                                                                                                     | **Verification**                             | **Priority** |
|---------|-------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------|--------------|
| NFR-024 | TypeScript strict mode, linting and formatting pass before merge.                                                                   | CI checks                                    | Must         |
| NFR-025 | Code is modular (features, shared components, API services) and changes merge through reviewed pull requests.                       | Repository review                            | Must         |
| NFR-026 | A README covers setup, environment variables, deployment, backup and restore; an administrator guide covers publishing and consent. | Another member follows it on a clean machine | Must         |

## 5.8 Availability

| **ID**  | **Requirement**                                                                                                                                        | **Verification**                         | **Priority** |
|---------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------|--------------|
| NFR-027 | After launch the public read pages are reachable in at least 99% of weekly checks, independent of API state. This is a target, not a vendor guarantee. | External uptime check of the static site | Should       |

## 5.9 Scalability

| **ID**  | **Requirement**                                                                                                                                                                | **Verification**                    | **Priority** |
|---------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------|--------------|
| NFR-030 | With 500 published records, list endpoints are paginated (at most 50 items) and the snapshot stays under 1 MB compressed; this keeps mobile data use and free-plan egress low. | Seeded data test                    | Should       |
| NFR-031 | 50 concurrent public readers cause no error on static pages; a demonstration needs no more than this.                                                                          | Simple load test of the static site | Could        |

## 5.10 Data integrity

| **ID**  | **Requirement**                                                                                             | **Verification**                             | **Priority** |
|---------|-------------------------------------------------------------------------------------------------------------|----------------------------------------------|--------------|
| NFR-032 | Relationships, uniqueness and value rules are enforced by PostgreSQL constraints as well as API validation. | Negative tests directly against the database | Must         |
| NFR-033 | Publishing is one database transaction: it fully succeeds or changes nothing.                               | Forced failure test                          | Must         |

## 5.11 Backup and recovery

| **ID**  | **Requirement**                                                                                                                                           | **Verification**    | **Priority** |
|---------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------|--------------|
| NFR-034 | A restore from export into an empty database is tested before launch and can be completed within 2 hours. At most 7 days of database changes may be lost. | Timed restore drill | Must         |

## 5.12 Mobile responsiveness

| **ID**  | **Requirement**                                                                                                                                    | **Verification**              | **Priority** |
|---------|----------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------|--------------|
| NFR-035 | Layouts are designed from 360 px upward with no horizontal page scrolling; the homepage transfers at most 1 MB on first load, to suit mobile data. | Device and network inspection | Must         |

# 6. Database and Data Requirements

## 6.1 Why PostgreSQL, and the role of Prisma

The data is strongly related: divisions own projects, people contribute
to many projects, records point to images and administrators, and
inquiries have notes. PostgreSQL enforces these with foreign keys,
unique and check constraints and transactions, and offers JSONB and
arrays for the few flexible fields.

**PostgreSQL** is the database server that stores data and executes SQL.
**Prisma ORM** is not a database: it is a TypeScript library and toolset
inside the Express API. A Prisma schema describes the models, Prisma
Client gives type-safe queries that are sent to PostgreSQL as SQL, and
Prisma Migrate versions schema changes. The browser never connects to
the database.

- Use Neon’s pooled connection string for the running API and a direct
  connection for migrations. Pin the Prisma version and follow that
  version’s configuration documentation.

- Check constraints are not all expressible in the Prisma schema; add
  them as SQL inside migration files.

- Use parameterised queries only; never build SQL from user input.

## 6.2 Model changes from v0.1

| **v0.1 shortcoming**                                                                                 | **Correction**                                                                                                      |
|------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| No place to keep a live version while a published item is edited.                                    | Columns are the working draft; published_data (JSONB) is the immutable copy the public sees until the next publish. |
| Password reset shared the Invitation entity.                                                         | Separate password_reset table.                                                                                      |
| Person and division, event and division, screenshots and division images had no relationship tables. | person_division, event_division, project_media, division_media.                                                     |
| Consent was a single attribute.                                                                      | consent_record keeps a history, including withdrawal.                                                               |
| Backup results and security actions had nowhere to be stored.                                        | backup_sync and audit_log.                                                                                          |
| No types, keys, constraints or indexes.                                                              | Full data dictionary below, validated by creating it on PostgreSQL 16.                                              |

## 6.3 Entity relationship diagrams

PK = primary key, FK = foreign key, UK = unique. In the connectors, a
double bar means exactly one, a circle with a bar means zero or one, and
a circle with a crow’s foot means zero or many. Grey boxes are tables
detailed in another diagram. The created_by, updated_by and published_by
links to admin_user are omitted from the drawings and listed in 6.4.

<img src="media/4d4f709446924962441e12ede73e00f7ec1210a6.png"
title="ER diagram A: accounts, sessions, inquiries and operations"
style="width:3.6875in;height:6.66667in"
alt="ER diagram A: accounts, sessions, inquiries and operations" />

Figure 5. ER diagram A: accounts, sessions, inquiries and operations

<img src="media/aa40c7da55015ad0c59efbb486dbf20c8a986c32.png"
title="ER diagram B: divisions, projects, people and media"
style="width:6.5625in;height:5.95833in"
alt="ER diagram B: divisions, projects, people and media" />

Figure 6. ER diagram B: divisions, projects, people and media

<img src="media/1be829f3714b45d214b8b91c5ff17d1f69c0fd3d.png"
title="ER diagram C: events, articles, history and site content"
style="width:6.5625in;height:4.70833in"
alt="ER diagram C: events, articles, history and site content" />

Figure 7. ER diagram C: events, articles, history and site content

## 6.4 Relationships and referential integrity

| **Parent**          | **Child**              | **Foreign key**  | **Cardinality** | **On delete** |
|---------------------|------------------------|------------------|-----------------|---------------|
| admin_user          | session                | user_id          | 1 to 0..\*      | CASCADE       |
| admin_user          | invitation             | invited_by       | 1 to 0..\*      | RESTRICT      |
| admin_user          | password_reset         | user_id          | 1 to 0..\*      | CASCADE       |
| admin_user          | password_reset         | issued_by        | 1 to 0..\*      | RESTRICT      |
| admin_user          | media_asset            | uploaded_by      | 1 to 0..\*      | RESTRICT      |
| media_asset         | site_content           | media_id         | 0..1 to 0..\*   | RESTRICT      |
| media_asset         | timeline_entry         | image_id         | 0..1 to 0..\*   | RESTRICT      |
| division            | project                | division_id      | 0..1 to 0..\*   | RESTRICT      |
| media_asset         | project                | cover_id         | 0..1 to 0..\*   | RESTRICT      |
| media_asset         | person                 | photo_id         | 0..1 to 0..\*   | RESTRICT      |
| project             | contribution           | project_id       | 1 to 0..\*      | CASCADE       |
| person              | contribution           | person_id        | 0..1 to 0..\*   | RESTRICT      |
| person              | person_division        | person_id        | 1 to 0..\*      | CASCADE       |
| division            | person_division        | division_id      | 1 to 0..\*      | CASCADE       |
| person              | consent_record         | person_id        | 1 to 0..\*      | CASCADE       |
| admin_user          | consent_record         | recorded_by      | 1 to 0..\*      | RESTRICT      |
| media_asset         | event                  | image_id         | 0..1 to 0..\*   | RESTRICT      |
| event               | event_division         | event_id         | 1 to 0..\*      | CASCADE       |
| division            | event_division         | division_id      | 1 to 0..\*      | CASCADE       |
| person              | article                | author_person_id | 0..1 to 0..\*   | RESTRICT      |
| media_asset         | article                | cover_id         | 0..1 to 0..\*   | RESTRICT      |
| project             | project_media          | project_id       | 1 to 0..\*      | CASCADE       |
| media_asset         | project_media          | media_id         | 1 to 0..\*      | RESTRICT      |
| division            | division_media         | division_id      | 1 to 0..\*      | CASCADE       |
| media_asset         | division_media         | media_id         | 1 to 0..\*      | RESTRICT      |
| partnership_inquiry | inquiry_note           | inquiry_id       | 1 to 0..\*      | CASCADE       |
| admin_user          | inquiry_note           | author_id        | 1 to 0..\*      | RESTRICT      |
| admin_user          | backup_sync            | requested_by     | 1 to 0..\*      | RESTRICT      |
| admin_user          | audit_log              | actor_id         | 0..1 to 0..\*   | RESTRICT      |
| admin_user          | each publishable table | created_by       | 1 to 0..\*      | RESTRICT      |
| admin_user          | each publishable table | updated_by       | 1 to 0..\*      | RESTRICT      |
| admin_user          | each publishable table | published_by     | 0..1 to 0..\*   | RESTRICT      |

Project to person is many-to-many through contribution; person or event
to division and project or division to media are many-to-many through
their junction tables. No relationship needs a separate one-to-one
table: data that would be one-to-one is held as columns, which avoids
needless joins.

## 6.5 Data dictionary

### Enumerated types

| **Type**             | **Values**                                                                       |
|----------------------|----------------------------------------------------------------------------------|
| admin_role           | content_admin, super_admin                                                       |
| content_status       | draft, published, hidden                                                         |
| event_status         | scheduled, postponed, cancelled, completed                                       |
| person_type          | member, alumni                                                                   |
| inquiry_status       | new, under_review, contacted, accepted, closed                                   |
| partnership_interest | sponsorship, workshop, mentorship, collaboration, internship, recruitment, other |
| article_category     | technical_insight, project_story, event_recap, competition, announcement         |
| sync_status          | pending, succeeded, failed                                                       |

### Common columns of publishable tables

Applies to site_content, achievement, timeline_entry, division, project,
person, event, article. Constraint: status \<\> published, or
published_data is not null. Index on status.

| **Column**     | **Type**       | **Constraints and default**                     |
|----------------|----------------|-------------------------------------------------|
| status         | content_status | NOT NULL DEFAULT 'draft'                        |
| published_data | jsonb          | NULL                                            |
| published_at   | timestamptz    | NULL                                            |
| published_by   | uuid           | FK → admin_user.id, on delete RESTRICT          |
| created_by     | uuid           | NOT NULL FK → admin_user.id, on delete RESTRICT |
| updated_by     | uuid           | NOT NULL FK → admin_user.id, on delete RESTRICT |
| version        | integer        | NOT NULL DEFAULT 1 CHECK (version \> 0)         |
| created_at     | timestamptz    | NOT NULL DEFAULT now()                          |
| updated_at     | timestamptz    | NOT NULL DEFAULT now()                          |

### admin_user

Approved administrator accounts (AdminUser).

| **Column**    | **Type**    | **Constraints and default**                  |
|---------------|-------------|----------------------------------------------|
| id            | uuid        | PK; DEFAULT gen_random_uuid()                |
| name          | text        | NOT NULL                                     |
| email         | text        | NOT NULL UNIQUE CHECK (email = lower(email)) |
| password_hash | text        | NULL                                         |
| role          | admin_role  | NOT NULL DEFAULT 'content_admin'             |
| is_active     | boolean     | NOT NULL DEFAULT true                        |
| created_at    | timestamptz | NOT NULL DEFAULT now()                       |
| updated_at    | timestamptz | NOT NULL DEFAULT now()                       |

CHECK (NOT is_active OR password_hash IS NOT NULL)

### session

Server-side sessions (Session).

| **Column**   | **Type**    | **Constraints and default**                    |
|--------------|-------------|------------------------------------------------|
| id           | uuid        | PK; DEFAULT gen_random_uuid()                  |
| user_id      | uuid        | NOT NULL FK → admin_user.id, on delete CASCADE |
| token_hash   | text        | NOT NULL UNIQUE                                |
| created_at   | timestamptz | NOT NULL DEFAULT now()                         |
| last_seen_at | timestamptz | NOT NULL DEFAULT now()                         |
| expires_at   | timestamptz | NOT NULL                                       |
| revoked_at   | timestamptz | NULL                                           |

Indexes: (user_id), (expires_at)

### invitation

Onboarding links only (Invitation).

| **Column** | **Type**    | **Constraints and default**                     |
|------------|-------------|-------------------------------------------------|
| id         | uuid        | PK; DEFAULT gen_random_uuid()                   |
| email      | text        | NOT NULL CHECK (email = lower(email))           |
| role       | admin_role  | NOT NULL DEFAULT 'content_admin'                |
| token_hash | text        | NOT NULL UNIQUE                                 |
| invited_by | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT |
| expires_at | timestamptz | NOT NULL                                        |
| used_at    | timestamptz | NULL                                            |
| revoked_at | timestamptz | NULL                                            |
| created_at | timestamptz | NOT NULL DEFAULT now()                          |

Indexes: (email)

### password_reset

Account recovery links only (new).

| **Column** | **Type**    | **Constraints and default**                     |
|------------|-------------|-------------------------------------------------|
| id         | uuid        | PK; DEFAULT gen_random_uuid()                   |
| user_id    | uuid        | NOT NULL FK → admin_user.id, on delete CASCADE  |
| token_hash | text        | NOT NULL UNIQUE                                 |
| issued_by  | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT |
| expires_at | timestamptz | NOT NULL                                        |
| used_at    | timestamptz | NULL                                            |
| created_at | timestamptz | NOT NULL DEFAULT now()                          |

Indexes: (user_id)

### media_asset

Image records; files live in the image service (MediaAsset).

| **Column**      | **Type**    | **Constraints and default**                       |
|-----------------|-------------|---------------------------------------------------|
| id              | uuid        | PK; DEFAULT gen_random_uuid()                     |
| provider_id     | text        | NOT NULL UNIQUE                                   |
| url             | text        | NOT NULL                                          |
| alt_text        | text        | NOT NULL                                          |
| permission_note | text        | NULL                                              |
| width           | integer     | NOT NULL CHECK (width \> 0)                       |
| height          | integer     | NOT NULL CHECK (height \> 0)                      |
| bytes           | integer     | NOT NULL CHECK (bytes \> 0 AND bytes \<= 5242880) |
| uploaded_by     | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT   |
| created_at      | timestamptz | NOT NULL DEFAULT now()                            |
| updated_at      | timestamptz | NOT NULL DEFAULT now()                            |

### site_content

Editable page text, statistics, contact details (SiteContent).

| **Column**   | **Type** | **Constraints and default**             |
|--------------|----------|-----------------------------------------|
| id           | uuid     | PK; DEFAULT gen_random_uuid()           |
| key          | text     | NOT NULL UNIQUE                         |
| value        | jsonb    | NOT NULL                                |
| is_statistic | boolean  | NOT NULL DEFAULT false                  |
| is_verified  | boolean  | NOT NULL DEFAULT false                  |
| as_of        | date     | NULL                                    |
| media_id     | uuid     | FK → media_asset.id, on delete RESTRICT |

For statistics, `value` contains `label`, `figure` and `display_order`; for
About sections, it contains `text` and `display_order`. Publication snapshots
preserve the display order. Homepage copy uses the fixed keys `home.hero`
(`heading`, `introduction`), `home.history` (`summary`) and
`home.partnership` (`summary`). Their public values come from publication
snapshots; the homepage section order remains fixed by FR-006.

Plus the common publishable columns.

### achievement

Verified achievements (Achievement).

| **Column**    | **Type** | **Constraints and default**             |
|---------------|----------|-----------------------------------------|
| id            | uuid     | PK; DEFAULT gen_random_uuid()           |
| title         | text     | NOT NULL                                |
| description   | text     | NOT NULL                                |
| year          | integer  | NULL CHECK (year BETWEEN 2000 AND 2100) |
| evidence      | text     | NULL                                    |
| is_verified   | boolean  | NOT NULL DEFAULT false                  |
| display_order | integer  | NOT NULL DEFAULT 0                      |

CHECK (status \<\> 'published' OR is_verified); Plus the common
publishable columns.

### timeline_entry

History timeline (TimelineEntry).

| **Column**    | **Type** | **Constraints and default**                 |
|---------------|----------|---------------------------------------------|
| id            | uuid     | PK; DEFAULT gen_random_uuid()               |
| year          | integer  | NOT NULL CHECK (year BETWEEN 2000 AND 2100) |
| exact_date    | date     | NULL                                        |
| title         | text     | NOT NULL                                    |
| description   | text     | NOT NULL                                    |
| image_id      | uuid     | FK → media_asset.id, on delete RESTRICT     |
| display_order | integer  | NOT NULL DEFAULT 0                          |

CHECK (exact_date IS NULL OR EXTRACT(YEAR FROM exact_date) = year);
Indexes: (display_order); Plus the common publishable columns.

### division

Club divisions (Division).

| **Column**    | **Type** | **Constraints and default**   |
|---------------|----------|-------------------------------|
| id            | uuid     | PK; DEFAULT gen_random_uuid() |
| name          | text     | NOT NULL UNIQUE               |
| slug          | text     | NOT NULL UNIQUE               |
| description   | text     | NOT NULL                      |
| capabilities  | text\[\] | NOT NULL DEFAULT '{}'         |
| technologies  | text\[\] | NOT NULL DEFAULT '{}'         |
| activities    | text     | NULL                          |
| display_order | integer  | NOT NULL DEFAULT 0            |

Indexes: (display_order); Plus the common publishable columns.

### project

Projects and case studies (Project).

| **Column**    | **Type** | **Constraints and default**             |
|---------------|----------|-----------------------------------------|
| id            | uuid     | PK; DEFAULT gen_random_uuid()           |
| division_id   | uuid     | FK → division.id, on delete RESTRICT    |
| title         | text     | NOT NULL                                |
| slug          | text     | NOT NULL UNIQUE                         |
| summary       | text     | NOT NULL                                |
| problem       | text     | NULL                                    |
| solution      | text     | NULL                                    |
| process       | text     | NULL                                    |
| outcomes      | text     | NULL                                    |
| technologies  | text\[\] | NOT NULL DEFAULT '{}'                   |
| demo_url      | text     | NULL                                    |
| repo_url      | text     | NULL                                    |
| cover_id      | uuid     | FK → media_asset.id, on delete RESTRICT |
| is_featured   | boolean  | NOT NULL DEFAULT false                  |
| display_order | integer  | NOT NULL DEFAULT 0                      |

Indexes: (division_id), (is_featured); Plus the common publishable
columns.

### person

Selected members and alumni (Person).

| **Column**    | **Type**    | **Constraints and default**             |
|---------------|-------------|-----------------------------------------|
| id            | uuid        | PK; DEFAULT gen_random_uuid()           |
| name          | text        | NOT NULL                                |
| slug          | text        | NOT NULL UNIQUE                         |
| person_type   | person_type | NOT NULL                                |
| role_title    | text        | NULL                                    |
| biography     | text        | NULL                                    |
| career_info   | text        | NULL                                    |
| links         | jsonb       | NOT NULL DEFAULT '\[\]'                 |
| photo_id      | uuid        | FK → media_asset.id, on delete RESTRICT |
| display_order | integer     | NOT NULL DEFAULT 0                      |

Plus the common publishable columns.

### contribution

Junction: project and contributor (Contribution).

| **Column**   | **Type**    | **Constraints and default**                 |
|--------------|-------------|---------------------------------------------|
| id           | uuid        | PK; DEFAULT gen_random_uuid()               |
| project_id   | uuid        | NOT NULL FK → project.id, on delete CASCADE |
| person_id    | uuid        | FK → person.id, on delete RESTRICT          |
| display_name | text        | NULL                                        |
| role         | text        | NULL                                        |
| created_at   | timestamptz | NOT NULL DEFAULT now()                      |

UNIQUE (project_id, person_id); CHECK (person_id IS NOT NULL OR
display_name IS NOT NULL); Indexes: (person_id)

### person_division

Junction: person and division (new).

| **Column**  | **Type** | **Constraints and default**                  |
|-------------|----------|----------------------------------------------|
| person_id   | uuid     | NOT NULL FK → person.id, on delete CASCADE   |
| division_id | uuid     | NOT NULL FK → division.id, on delete CASCADE |

PRIMARY KEY (person_id, division_id); Indexes: (division_id)

### consent_record

Permission history for a person (new).

| **Column**      | **Type**    | **Constraints and default**                     |
|-----------------|-------------|-------------------------------------------------|
| id              | uuid        | PK; DEFAULT gen_random_uuid()                   |
| person_id       | uuid        | NOT NULL FK → person.id, on delete CASCADE      |
| permitted_items | text\[\]    | NOT NULL                                        |
| granted_on      | date        | NOT NULL                                        |
| withdrawn_at    | timestamptz | NULL                                            |
| evidence_note   | text        | NOT NULL                                        |
| recorded_by     | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT |
| created_at      | timestamptz | NOT NULL DEFAULT now()                          |

Indexes: (person_id)

### event

Events (Event).

| **Column**    | **Type**     | **Constraints and default**             |
|---------------|--------------|-----------------------------------------|
| id            | uuid         | PK; DEFAULT gen_random_uuid()           |
| title         | text         | NOT NULL                                |
| slug          | text         | NOT NULL UNIQUE                         |
| description   | text         | NOT NULL                                |
| starts_at     | timestamptz  | NOT NULL                                |
| ends_at       | timestamptz  | NOT NULL                                |
| location      | text         | NOT NULL                                |
| event_status  | event_status | NOT NULL DEFAULT 'scheduled'            |
| external_url  | text         | NULL                                    |
| image_id      | uuid         | FK → media_asset.id, on delete RESTRICT |
| is_featured   | boolean      | NOT NULL DEFAULT false                  |
| display_order | integer      | NOT NULL DEFAULT 0                      |

CHECK (ends_at \>= starts_at); Indexes: (starts_at); Plus the common
publishable columns.

### event_division

Junction: event and organising division (new).

| **Column**  | **Type** | **Constraints and default**                  |
|-------------|----------|----------------------------------------------|
| event_id    | uuid     | NOT NULL FK → event.id, on delete CASCADE    |
| division_id | uuid     | NOT NULL FK → division.id, on delete CASCADE |

PRIMARY KEY (event_id, division_id); Indexes: (division_id)

### article

Insights and updates (Article).

| **Column**       | **Type**         | **Constraints and default**             |
|------------------|------------------|-----------------------------------------|
| id               | uuid             | PK; DEFAULT gen_random_uuid()           |
| title            | text             | NOT NULL                                |
| slug             | text             | NOT NULL UNIQUE                         |
| summary          | text             | NOT NULL                                |
| content          | text             | NOT NULL                                |
| category         | article_category | NOT NULL                                |
| author_name      | text             | NOT NULL                                |
| author_person_id | uuid             | FK → person.id, on delete RESTRICT      |
| cover_id         | uuid             | FK → media_asset.id, on delete RESTRICT |
| publication_date | date             | NULL                                    |

Indexes: (publication_date), (category); Plus the common publishable
columns.

### project_media

Junction: project screenshots (new).

| **Column**    | **Type** | **Constraints and default**                      |
|---------------|----------|--------------------------------------------------|
| project_id    | uuid     | NOT NULL FK → project.id, on delete CASCADE      |
| media_id      | uuid     | NOT NULL FK → media_asset.id, on delete RESTRICT |
| display_order | integer  | NOT NULL DEFAULT 0                               |

PRIMARY KEY (project_id, media_id); Indexes: (media_id)

### division_media

Junction: division images (new).

| **Column**    | **Type** | **Constraints and default**                      |
|---------------|----------|--------------------------------------------------|
| division_id   | uuid     | NOT NULL FK → division.id, on delete CASCADE     |
| media_id      | uuid     | NOT NULL FK → media_asset.id, on delete RESTRICT |
| display_order | integer  | NOT NULL DEFAULT 0                               |

PRIMARY KEY (division_id, media_id); Indexes: (media_id)

### partnership_inquiry

Company inquiries (PartnershipInquiry).

| **Column**      | **Type**             | **Constraints and default**                               |
|-----------------|----------------------|-----------------------------------------------------------|
| id              | uuid                 | PK; DEFAULT gen_random_uuid()                             |
| company_name    | text                 | NOT NULL                                                  |
| contact_person  | text                 | NOT NULL                                                  |
| email           | text                 | NOT NULL                                                  |
| interest        | partnership_interest | NOT NULL                                                  |
| message         | text                 | NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000) |
| status          | inquiry_status       | NOT NULL DEFAULT 'new'                                    |
| idempotency_key | uuid                 | NOT NULL UNIQUE                                           |
| reference       | text                 | NOT NULL UNIQUE                                           |
| created_at      | timestamptz          | NOT NULL DEFAULT now()                                    |
| updated_at      | timestamptz          | NOT NULL DEFAULT now()                                    |

Indexes: (status, created_at)

### inquiry_note

Internal notes (InquiryNote).

| **Column** | **Type**    | **Constraints and default**                             |
|------------|-------------|---------------------------------------------------------|
| id         | uuid        | PK; DEFAULT gen_random_uuid()                           |
| inquiry_id | uuid        | NOT NULL FK → partnership_inquiry.id, on delete CASCADE |
| author_id  | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT         |
| body       | text        | NOT NULL                                                |
| created_at | timestamptz | NOT NULL DEFAULT now()                                  |

Indexes: (inquiry_id)

### general_inquiry

General contact messages (GeneralInquiry).

| **Column**      | **Type**       | **Constraints and default**                               |
|-----------------|----------------|-----------------------------------------------------------|
| id              | uuid           | PK; DEFAULT gen_random_uuid()                             |
| name            | text           | NOT NULL                                                  |
| email           | text           | NOT NULL                                                  |
| subject         | text           | NOT NULL                                                  |
| message         | text           | NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000) |
| status          | inquiry_status | NOT NULL DEFAULT 'new'                                    |
| idempotency_key | uuid           | NOT NULL UNIQUE                                           |
| reference       | text           | NOT NULL UNIQUE                                           |
| created_at      | timestamptz    | NOT NULL DEFAULT now()                                    |
| updated_at      | timestamptz    | NOT NULL DEFAULT now()                                    |

Indexes: (status, created_at)

### backup_sync

Fallback synchronisation attempts (new).

| **Column**          | **Type**    | **Constraints and default**                     |
|---------------------|-------------|-------------------------------------------------|
| id                  | uuid        | PK; DEFAULT gen_random_uuid()                   |
| publication_version | bigint      | NOT NULL                                        |
| status              | sync_status | NOT NULL DEFAULT 'pending'                      |
| attempts            | integer     | NOT NULL DEFAULT 0 CHECK (attempts \>= 0)       |
| error_message       | text        | NULL                                            |
| requested_by        | uuid        | NOT NULL FK → admin_user.id, on delete RESTRICT |
| created_at          | timestamptz | NOT NULL DEFAULT now()                          |
| finished_at         | timestamptz | NULL                                            |

Indexes: (status, created_at)

### audit_log

Security and publishing actions (new).

| **Column**  | **Type**    | **Constraints and default**            |
|-------------|-------------|----------------------------------------|
| id          | uuid        | PK; DEFAULT gen_random_uuid()          |
| actor_id    | uuid        | FK → admin_user.id, on delete RESTRICT |
| action      | text        | NOT NULL                               |
| entity_type | text        | NOT NULL                               |
| entity_id   | uuid        | NULL                                   |
| created_at  | timestamptz | NOT NULL DEFAULT now()                 |

Indexes: (entity_type, entity_id), (created_at)

## 6.6 Data handling rules

- Primary keys and unique constraints are indexed automatically; further
  indexes are listed per table.

- Services update updated_at, updated_by and version on every change; a
  save with an old version is refused (409).

- published_data holds only public fields. Removing consent or a
  contributor also regenerates the published_data of every affected
  record.

- An image may be deleted only when no foreign key and no published_data
  refers to it.

- The last-Super-Administrator rule spans rows, so it is enforced in one
  transaction that locks the Super Administrator rows before changing
  any of them.

- A deactivated administrator is never physically deleted, preserving
  authorship.

- All text is UTF-8; times are stored as timestamptz and displayed in
  East Africa Time.

- The published Sheet is readable by anyone with its address, so it
  holds only public fields. Accounts, inquiries, consent records and
  notes are never copied.

# 7. Business Rules

| **ID** | **Rule**                                                                                                                                      |
|--------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| BR-01  | Only approved administrators hold accounts; there is no public registration.                                                                  |
| BR-02  | Only a Super Administrator manages accounts and roles; at least one active Super Administrator remains.                                       |
| BR-03  | Statistics, achievements, history and project outcomes are published only after verification against evidence.                                |
| BR-04  | Unknown facts are omitted, never estimated or invented.                                                                                       |
| BR-05  | Personal information and photographs require recorded permission, which may be withdrawn.                                                     |
| BR-06  | Only published content is visible publicly or written to backups.                                                                             |
| BR-07  | The official logo is not redrawn, recoloured, stretched or replaced.                                                                          |
| BR-08  | Placeholders are clearly identified during development and removed or retained as labelled placeholders, never presented as real photographs. |
| BR-09  | Partnership and general inquiries are recorded and displayed separately.                                                                      |
| BR-10  | Inquiry status is one of New, Under Review, Contacted, Accepted, Closed. New inquiries start as New; Closed may be reopened.                  |
| BR-11  | An achievement scoreboard is not provided.                                                                                                    |
| BR-12  | PostgreSQL is the only authoritative store; fallback copies are generated, never hand-edited.                                                 |
| BR-13  | Publication success and backup success are recorded and reported separately.                                                                  |
| BR-14  | Invitation creates access for a new account; recovery restores an existing active one. Neither reactivates a deactivated account.             |
| BR-15  | Only hidden or never-published items may be permanently deleted.                                                                              |

# 8. Use Cases and Use Case Descriptions

The Super Administrator inherits every Content Administrator use case.

<img src="media/32a5fdc75459cd6e42a4a2004efe8d8149f233ab.png"
title="Use case diagram" style="width:6.5625in;height:5.84375in"
alt="Use case diagram" />

Figure 8. Use case diagram

### UC-01 Explore club information

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Public Visitor</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Site is reachable.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Visitor opens the website.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Opens the homepage.</p>
<p>2. Reads summaries.</p>
<p>3. Opens About, Divisions or People.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Uses the footer or menu to move between sections.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>API unavailable: Sheet or bundled content with a saved-content
notice.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Published information viewed.</td>
</tr>
</tbody>
</table>

### UC-02 View projects and case studies

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Public Visitor</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Projects are published.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Visitor selects Our Work.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Browses the list.</p>
<p>2. Opens a project.</p>
<p>3. Reads the case study and follows an approved link.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Arrives from a division page.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Hidden or unknown item: not-found page.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Project viewed.</td>
</tr>
</tbody>
</table>

### UC-03 View events and articles

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Public Visitor</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>None.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Visitor selects Events or Insights.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Views the list.</p>
<p>2. Opens an item.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Browses the past-event archive or filters articles.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>No items: empty state.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Item or empty state viewed.</td>
</tr>
</tbody>
</table>

### UC-04 Submit a partnership or general inquiry

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Public Visitor</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>API reachable.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Visitor opens Partner With Us or Contact.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Completes the form.</p>
<p>2. Submits.</p>
<p>3. System validates and stores it as New.</p>
<p>4. System shows a reference number.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>General question: uses the contact email or general form.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Invalid input: field errors. API asleep or down: values kept,
not-sent message and email address. Rate limit: retry later.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Inquiry stored exactly once, or the visitor knows it was not
sent.</td>
</tr>
</tbody>
</table>

### UC-05 Sign in

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Active account.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Administrator opens /admin.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Enters email and password.</p>
<p>2. System verifies and creates a session.</p>
<p>3. Dashboard opens.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Valid session exists: dashboard opens directly.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Wrong or inactive: generic failure. Five failures: delay. API
waking: progress message.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Authenticated session.</td>
</tr>
</tbody>
</table>

### UC-06 Preview and publish website content

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in; a draft exists.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Administrator selects Preview.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Reviews the draft in public layout.</p>
<p>2. Returns to correct it if needed.</p>
<p>3. Selects Publish and confirms.</p>
<p>4. System validates and commits publication.</p>
<p>5. System synchronises the Sheet and reports both results.</p>
<p>6. Administrator opens the public page.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Saves as draft and publishes later.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Validation failure: not published. Concurrent edit: conflict,
reload. Sync failure: published, backup failed, Retry.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Content public; backup status recorded.</td>
</tr>
</tbody>
</table>

### UC-07 Upload and replace media

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in; editing content or in the media library.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Administrator selects Upload or Replace.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Chooses a JPEG, PNG or WebP file.</p>
<p>2. Enters alternative text and permission note.</p>
<p>3. System checks and uploads it.</p>
<p>4. Administrator attaches it and saves the draft.</p>
<p>5. Publishes to make the change public.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Selects an existing library image.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Wrong type or size: rejected. Image service failure: old image kept
and error shown. Delete of an image in use: blocked.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Image stored and referenced.</td>
</tr>
</tbody>
</table>

### UC-08 Hide or unpublish content

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Item published.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Administrator selects Hide.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Confirms.</p>
<p>2. System removes it from the API.</p>
<p>3. System writes the Sheet and requests a rebuild.</p>
<p>4. System reports which copies are updated.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Republishes later.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Sync or rebuild failure: warning that older copies still hold the
item; Retry.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Item not publicly served by the API.</td>
</tr>
</tbody>
</table>

### UC-09 Review partnership inquiries

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Administrator opens Inquiries.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Opens a New inquiry.</p>
<p>2. Sets Under Review.</p>
<p>3. Contacts the company outside the system.</p>
<p>4. Sets Contacted and, later, Accepted or Closed.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Adds an internal note or filters the list (Should).</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Changed by another administrator: reload.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Status and notes recorded.</td>
</tr>
</tbody>
</table>

### UC-10 Invite and manage administrators

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in as Super Administrator.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>CSEC approves a new administrator or a role change.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Opens Accounts.</p>
<p>2. Enters name, email and role.</p>
<p>3. Copies the invitation link and sends it privately.</p>
<p>4. Invitee sets a password and the account activates.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Changes a role or activates or deactivates an account.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Existing account or expired link: refused or reissued. Last active
Super Administrator: action refused.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Access updated and logged.</td>
</tr>
</tbody>
</table>

### UC-11 Create and publish an event

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Active account.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>A new club event must be announced.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Signs in.</p>
<p>2. Opens Events and selects New event.</p>
<p>3. Enters title, description, start, end, location and status.</p>
<p>4. Uploads a photo and enters alternative text.</p>
<p>5. Saves the draft.</p>
<p>6. Previews it.</p>
<p>7. Publishes.</p>
<p>8. Sees “Published” and the backup result.</p>
<p>9. Opens the public page and verifies the event.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Publishes without a photo (a neutral placeholder layout is used).
Returns from preview to correct. Later edits and republishes, or marks
postponed or cancelled.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Missing field or end before start: not saved for publishing. Upload
failure: draft kept. Publish failure: stays draft. Sync failure: public
but backup failed, Retry.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Event visible publicly; draft and version recorded.</td>
</tr>
</tbody>
</table>

### UC-12 Create and publish a project

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in; facts and permissions confirmed.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>A project is approved for display.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Opens Projects and selects New.</p>
<p>2. Enters title, summary, division, technologies and case study
sections.</p>
<p>3. Adds approved contributors.</p>
<p>4. Uploads cover and screenshots.</p>
<p>5. Saves, previews and publishes.</p>
<p>6. Verifies the public page.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Names a contributor who has no profile. Marks the project
featured.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Unapproved contributor or invalid link: corrected before publishing.
Duplicate slug: change title or slug.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Project public and linked to its division.</td>
</tr>
</tbody>
</table>

### UC-13 Manage divisions

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in; division facts supplied.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>A division is added or changes.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Opens Divisions.</p>
<p>2. Creates or edits name, description, capabilities and
technologies.</p>
<p>3. Attaches images and sets order.</p>
<p>4. Saves, previews and publishes.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Hides an inactive division.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Duplicate name: refused. Delete with linked projects: blocked until
reassigned.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Public divisions match approved facts.</td>
</tr>
</tbody>
</table>

### UC-14 Manage people and consent

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Content Administrator, Super Administrator</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Signed in; written or recorded permission obtained.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>A person agrees to be featured or withdraws.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Creates the profile.</p>
<p>2. Records permitted items, date and evidence note.</p>
<p>3. Uploads the approved photo.</p>
<p>4. Previews and publishes.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Withdrawal: records it, hides the profile and regenerates affected
project credits.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>No consent: publication blocked. Sync failure: retry and, if urgent,
unpublish the Sheet by hand.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Only permitted information is public.</td>
</tr>
</tbody>
</table>

### UC-15 Recover an account

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Field</strong></th>
<th><strong>Description</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>Primary actor</td>
<td>Super Administrator; account holder</td>
</tr>
<tr class="even">
<td>Preconditions</td>
<td>Active account; holder cannot sign in.</td>
</tr>
<tr class="odd">
<td>Trigger</td>
<td>Holder asks for recovery.</td>
</tr>
<tr class="even">
<td>Main success scenario</td>
<td><p>1. Super Administrator confirms identity.</p>
<p>2. Issues a recovery link.</p>
<p>3. Holder sets a new password.</p>
<p>4. System revokes old sessions.</p>
<p>5. Holder signs in.</p></td>
</tr>
<tr class="odd">
<td>Alternative flows</td>
<td>Sole Super Administrator locked out: team runs the server-side
recovery script.</td>
</tr>
<tr class="even">
<td>Exception flows</td>
<td>Link used or expired: issue a new one. Deactivated account: not
recoverable until reactivated by decision.</td>
</tr>
<tr class="odd">
<td>Postconditions</td>
<td>Access restored; action logged.</td>
</tr>
</tbody>
</table>

# 9. Architecture, Constraints and Dependencies

## 9.1 High-level architecture

<img src="media/a0e567427debc28451f79ab0ab1b2425fd01fad4.png"
title="High-level system architecture"
style="width:6.5625in;height:2.6875in"
alt="High-level system architecture" />

Figure 9. High-level system architecture

| **Layer**                                       | **Responsibility**                                                      |
|-------------------------------------------------|-------------------------------------------------------------------------|
| React application (TypeScript, Tailwind, HTML5) | Public pages and administrator screens; fallback logic.                 |
| Express REST API (TypeScript on Node.js)        | Authentication, authorization, validation, publishing, synchronisation. |
| Prisma ORM                                      | Type-safe database access and migrations from the API.                  |
| PostgreSQL                                      | Authoritative data and integrity rules.                                 |
| Cloudinary, Google Sheets, bundled JSON         | Images and fallback copies.                                             |

## 9.2 Free-plan limitations (from official pages, 29 December 2026)

Terms can change. No plan below is assumed permanent or unlimited.
Recheck before launch.

| **Service**                  | **Relevant limitation**                                                                                                                                                                                                                                                                                        | **Mitigation and alternative**                                                                          |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Render free web service (R3) | Spins down after 15 minutes without inbound traffic; about one minute to wake; ephemeral filesystem; 750 instance-hours per workspace per month; may restart at any time; may suspend services with unusually high outgoing traffic; SMTP ports blocked. Render says not to use free instances for production. | Fallback chain, progress state, external storage. Accept the risk (OQ-09) or move to a paid plan later. |
| Render free Postgres (R3)    | Expires 30 days after creation; no backups.                                                                                                                                                                                                                                                                    | Not used.                                                                                               |
| Neon Free, PostgreSQL (R4)   | 1 GB storage and 100 compute-unit hours per project per month; 5 GB egress; compute sleeps after 5 idle minutes; 6-hour restore window. Exceeding compute or egress suspends compute until the next period. No card needed.                                                                                    | No keep-alive pings to the database; weekly pg_dump. Alternative: another managed PostgreSQL host.      |
| Cloudinary Free (R7)         | 25 credits a month shared by transformations, storage and bandwidth; 10 MB maximum image; no card needed.                                                                                                                                                                                                      | 5 MB upload limit, few size variants, monitor usage. Alternative: another object store.                 |
| Cloudflare Pages Free (R8)   | 500 builds a month; 20,000 files; 25 MiB per file.                                                                                                                                                                                                                                                             | Rate-limit rebuilds. Alternative: another static host.                                                  |
| Google Sheets (R9)           | API: 300 requests per minute per project and 60 per user; 50,000 characters per cell; published data is public.                                                                                                                                                                                                | One batch write per publication; public fields only; bundled JSON as last resort.                       |

## 9.3 Database and image hosting options

| **Option**               | **Assessment**                                                    | **Status**           |
|--------------------------|-------------------------------------------------------------------|----------------------|
| Neon Free                | PostgreSQL, no card, no inactivity pause; limits above.           | Proposed             |
| Render free Postgres     | 30-day expiry.                                                    | Rejected             |
| Other managed PostgreSQL | Possible because Prisma and SQL are standard; verify terms first. | Open                 |
| Cloudinary Free          | Upload API, resizing and delivery.                                | Proposed             |
| Images in GitHub         | Administrators could not upload without a rebuild.                | Fallback assets only |
| Render local disk        | Files are lost on restart or redeploy.                            | Rejected             |

## 9.4 Configuration and secrets

- Database URLs, Cloudinary keys, the Google service account key, the
  deploy-hook address and session settings live in host environment
  variables; only a .env.example with empty values is committed.

- Nothing secret is placed in frontend variables, which are visible to
  every visitor.

- Accounts for hosting, database, images and Sheets belong to the club,
  with at least two people able to access them.

## 9.5 Risks

| **Risk**                                               | **Effect**            | **Response**                                       |
|--------------------------------------------------------|-----------------------|----------------------------------------------------|
| Five-day schedule against a large Must list            | Incomplete demo       | Follow Appendix F; finish the event path first.    |
| Cold start during the demonstration                    | Slow sign-in and form | Open site, API and admin a few minutes beforehand. |
| Sheet read or update delay does not behave as expected | Weak second fallback  | Test on day 1; bundled JSON still covers outages.  |
| Content not supplied in time                           | Empty sections        | Collect now; honest empty states.                  |
| Free-plan terms change                                 | Feature stops         | Service modules and exports allow replacement.     |
| Loss of administrator access                           | Cannot publish        | Two Super Administrators and recovery script.      |

# 10. Acceptance Criteria

Each requirement carries its own acceptance criteria. The competition
release is accepted when all of the following hold.

| **ID** | **Release criterion**                                                                                                                                             |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| AC-01  | Every Must functional requirement passes its acceptance criteria.                                                                                                 |
| AC-02  | All Must non-functional requirements are verified, or a deviation is approved in writing.                                                                         |
| AC-03  | Public pages work with Render stopped, and again with Google Sheets blocked.                                                                                      |
| AC-04  | An administrator completes create, preview, publish and hide for each Must content type.                                                                          |
| AC-05  | A partnership inquiry travels from form to dashboard and through a status change.                                                                                 |
| AC-06  | Role tests show visitors and Content Administrators cannot reach restricted functions.                                                                            |
| AC-07  | CSEC confirms in writing that published facts, names and photographs are verified and permitted.                                                                  |
| AC-08  | The official logo is used unaltered; no unlabelled placeholder remains.                                                                                           |
| AC-09  | Source code, README, administrator guide and a tested data export are handed over.                                                                                |
| AC-10  | Demonstration: sign in, create an event, upload a photo, save draft, preview, publish and verify the public event, on a phone-width screen, without editing code. |
| AC-11  | Database constraints reject duplicate slugs and emails, orphan references and an event ending before it starts.                                                   |
| AC-12  | With the Sheet unreachable, publishing reports publication success and backup failure separately, and Retry works.                                                |

## 10.1 Competition deliverables and later enhancements

| **Competition release**                                                                                                                                | **Longer-term**                                                                                 |
|--------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|
| All Must items: public core pages, admin authentication, essential CMS, images, preview and publish, partnership and contact, fallback.                | Automated email notifications; search and filtering; multi-factor sign-in; analytics.           |
| Should items if time permits: People, Insights, media library, notes and filters, general inquiry form, invitation and recovery screens, audit fields. | Amharic or Afaan Oromo interface; version history and scheduled publishing; advanced animation. |

# 11. Requirements Traceability Matrix

Test case IDs are reserved; the test cases are still to be written.

## 11.1 Functional requirements

| **Requirement** | **Title**                                         | **Objective** | **Use case** | **Priority** | **Test** |
|-----------------|---------------------------------------------------|---------------|--------------|--------------|----------|
| FR-001          | Site navigation and footer                        | OBJ-01        | UC-01        | Must         | TC-001   |
| FR-002          | Published content only                            | OBJ-10        | UC-06        | Must         | TC-002   |
| FR-003          | Empty, loading and not-found states               | OBJ-01        | UC-01        | Must         | TC-003   |
| FR-004          | Hero and identity                                 | OBJ-01        | UC-01        | Must         | TC-004   |
| FR-005          | Verified impact statistics                        | OBJ-05        | UC-01        | Must         | TC-005   |
| FR-006          | Homepage sections and order                       | OBJ-01        | UC-01        | Must         | TC-006   |
| FR-007          | Featured achievements                             | OBJ-05        | UC-01        | Must         | TC-007   |
| FR-008          | Featured people stories                           | OBJ-06        | UC-01        | Should       | TC-008   |
| FR-009          | About page                                        | OBJ-02        | UC-01        | Must         | TC-009   |
| FR-010          | Historical timeline                               | OBJ-02        | UC-01        | Must         | TC-010   |
| FR-011          | Timeline management                               | OBJ-02        | UC-06        | Must         | TC-011   |
| FR-012          | Division capability cards                         | OBJ-03        | UC-01        | Must         | TC-012   |
| FR-013          | Division detail page                              | OBJ-03        | UC-01        | Must         | TC-013   |
| FR-014          | Division management                               | OBJ-03        | UC-13        | Must         | TC-014   |
| FR-015          | Project portfolio                                 | OBJ-04        | UC-02        | Must         | TC-015   |
| FR-016          | Project detail                                    | OBJ-04        | UC-02        | Must         | TC-016   |
| FR-017          | Case study narrative                              | OBJ-04        | UC-02        | Must         | TC-017   |
| FR-018          | Project management                                | OBJ-04        | UC-12        | Must         | TC-018   |
| FR-019          | Curated profiles                                  | OBJ-06        | UC-01        | Should       | TC-019   |
| FR-020          | Profile management and consent                    | OBJ-06        | UC-14        | Should       | TC-020   |
| FR-021          | Event listing and archive                         | OBJ-07        | UC-03        | Must         | TC-021   |
| FR-022          | Event details                                     | OBJ-07        | UC-03        | Must         | TC-022   |
| FR-023          | Event management                                  | OBJ-07        | UC-11        | Must         | TC-023   |
| FR-024          | Article listing and reading                       | OBJ-08        | UC-03        | Should       | TC-024   |
| FR-025          | Article management                                | OBJ-08        | UC-06        | Should       | TC-025   |
| FR-026          | Partnership page                                  | OBJ-09        | UC-04        | Must         | TC-026   |
| FR-027          | Partnership inquiry submission                    | OBJ-09        | UC-04        | Must         | TC-027   |
| FR-028          | Submission when the backend is slow or down       | OBJ-09        | UC-04        | Must         | TC-028   |
| FR-029          | Spam protection                                   | OBJ-09        | UC-04        | Must         | TC-029   |
| FR-030          | General contact information                       | OBJ-01        | UC-01        | Must         | TC-030   |
| FR-031          | General inquiry form                              | OBJ-01        | UC-04        | Should       | TC-031   |
| FR-032          | Dashboard overview                                | OBJ-10        | UC-06        | Must         | TC-032   |
| FR-033          | Homepage, achievement and site content management | OBJ-05        | UC-06        | Must         | TC-033   |
| FR-034          | Administrator sign-in and sign-out                | OBJ-10        | UC-05        | Must         | TC-034   |
| FR-035          | No public registration                            | OBJ-10        | UC-10        | Must         | TC-035   |
| FR-036          | Administrator invitation                          | OBJ-10        | UC-10        | Should       | TC-036   |
| FR-037          | Account administration                            | OBJ-10        | UC-10        | Must         | TC-037   |
| FR-038          | Server-side authorization                         | OBJ-10        | UC-05        | Must         | TC-038   |
| FR-039          | Draft, preview and publish                        | OBJ-10        | UC-06        | Must         | TC-039   |
| FR-040          | Hide, unpublish and delete                        | OBJ-10        | UC-08        | Must         | TC-040   |
| FR-041          | Validation, errors and confirmation               | OBJ-10        | UC-06        | Must         | TC-041   |
| FR-042          | Content audit information                         | OBJ-10        | UC-06        | Should       | TC-042   |
| FR-043          | Image upload and replacement                      | OBJ-10        | UC-07        | Must         | TC-043   |
| FR-044          | Media library                                     | OBJ-10        | UC-07        | Should       | TC-044   |
| FR-045          | Review inquiries                                  | OBJ-09        | UC-09        | Must         | TC-045   |
| FR-046          | Inquiry status                                    | OBJ-09        | UC-09        | Must         | TC-046   |
| FR-047          | Three-level content retrieval                     | OBJ-11        | UC-01        | Must         | TC-047   |
| FR-048          | Backup synchronisation                            | OBJ-11        | UC-06        | Must         | TC-048   |
| FR-049          | Bundled JSON and freshness notice                 | OBJ-11        | UC-01        | Must         | TC-049   |
| FR-050          | Password recovery                                 | OBJ-10        | UC-15        | Should       | TC-050   |
| FR-051          | Session expiry and revocation                     | OBJ-10        | UC-05        | Must         | TC-051   |
| FR-052          | Publication and backup status                     | OBJ-10        | UC-11        | Must         | TC-052   |
| FR-053          | Removal from fallback copies                      | OBJ-11        | UC-08        | Must         | TC-053   |
| FR-054          | Internal inquiry notes                            | OBJ-09        | UC-09        | Should       | TC-054   |
| FR-055          | Change own password                               | OBJ-10        | UC-05        | Should       | TC-055   |
| FR-056          | Inquiry deletion                                  | OBJ-09        | UC-09        | Should       | TC-056   |

## 11.2 Objective coverage

| **Objective** | **Functional requirements**                                                                                                            |
|---------------|----------------------------------------------------------------------------------------------------------------------------------------|
| OBJ-01        | FR-001, FR-003, FR-004, FR-006, FR-030, FR-031                                                                                         |
| OBJ-02        | FR-009, FR-010, FR-011                                                                                                                 |
| OBJ-03        | FR-012, FR-013, FR-014                                                                                                                 |
| OBJ-04        | FR-015, FR-016, FR-017, FR-018                                                                                                         |
| OBJ-05        | FR-005, FR-007, FR-033                                                                                                                 |
| OBJ-06        | FR-008, FR-019, FR-020                                                                                                                 |
| OBJ-07        | FR-021, FR-022, FR-023                                                                                                                 |
| OBJ-08        | FR-024, FR-025                                                                                                                         |
| OBJ-09        | FR-026, FR-027, FR-028, FR-029, FR-045, FR-046, FR-054, FR-056                                                                         |
| OBJ-10        | FR-002, FR-032, FR-034, FR-035, FR-036, FR-050, FR-051, FR-055, FR-037, FR-038, FR-039, FR-052, FR-040, FR-041, FR-042, FR-043, FR-044 |
| OBJ-11        | FR-053, FR-047, FR-048, FR-049                                                                                                         |

## 11.3 Non-functional requirements

NFR-001 to NFR-035 are verified by the method stated beside each in
Section 5 and are covered by release criterion AC-02. NFR-006, NFR-007,
NFR-008 and NFR-027 also support OBJ-11.

# 12. Appendices

## Appendix A. Open questions

| **ID** | **Question**                                                                                                                                    | **Owner**     | **Status** |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------|---------------|------------|
| OQ-01  | Where is the challenge brief? What are the judging criteria and required deliverables?                                                          | Team          | Open       |
| OQ-02  | Deadline is 3 January 2027. What time and submission format? How many developers, and who does what?                                            | Team          | Open       |
| OQ-03  | Please supply the logo as SVG or larger PNG, any light variant and usage rules.                                                                 | CSEC          | Open       |
| OQ-04  | Division names, descriptions and leads?                                                                                                         | CSEC          | Open       |
| OQ-05  | Evidence, years and “as of” date for statistics, ETCPC hosting, ICPC finalists and hackathon wins?                                              | CSEC          | Open       |
| OQ-06  | colleges.astu.edu.et: who built it, with what, for what problem, and may it be shown?                                                           | CSEC          | Open       |
| OQ-07  | Which administrators are approved (three initially?) and who are the two Super Administrators?                                                  | CSEC          | Open       |
| OQ-08  | Approve Neon (database), Cloudinary (images) and Cloudflare Pages.                                                                              | Team          | Open       |
| OQ-09  | Accept free Render for the competition and for real use after it, although Render advises against production use?                               | CSEC and team | Open       |
| OQ-10  | Are email notifications needed later, and through which HTTPS-based service?                                                                    | CSEC          | Open       |
| OQ-11  | Who owns csec-astu.org, DNS and service accounts? Is the domain registered and available to point before 3 January?                             | CSEC          | Open       |
| OQ-12  | Inquiry retention period, deletion authority and privacy notice text?                                                                           | CSEC          | Open       |
| OQ-13  | Mission, vision, contact details and approved photographs?                                                                                      | CSEC          | Open       |
| OQ-14  | Approve moving invitation and recovery screens to Should, with MVP accounts created by script?                                                  | CSEC and team | Open       |
| OQ-15  | Spike: can the browser read the published Sheet cross-origin, and how long do updates take? If unsuitable, approve a replacement second source. | Team          | Open       |
| OQ-16  | Approve case studies as Must with a simple fixed layout?                                                                                        | Team          | Open       |

## Appendix B. Assumptions requiring approval

| **ID** | **Assumption**                                              | **If false**                                                                                                                      |
|--------|-------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| A-01   | Administrators supply and verify content.                   | Sections stay empty.                                                                                                              |
| A-02   | Traffic is low.                                             | Free-plan limits may be exceeded.                                                                                                 |
| A-03   | English is the only interface language.                     | Localisation must be designed.                                                                                                    |
| A-04   | A club service account and Sheet can be created.            | Second fallback must change.                                                                                                      |
| A-05   | Free accounts can be club-owned.                            | Handover risk.                                                                                                                    |
| A-06   | api.csec-astu.org can point to Render.                      | Without it, the session cookie is cross-site and may be blocked; serve the API under the site origin through a proxy or redesign. |
| A-07   | At least two developers can work full time until 3 January. | Cut Must scope further.                                                                                                           |

## Appendix C. Decisions

| **ID** | **Decision**                                                    | **Reason**                                               | **Status** |
|--------|-----------------------------------------------------------------|----------------------------------------------------------|------------|
| D-01   | PostgreSQL with Prisma ORM; TypeScript throughout.              | Project decision; replaces the MongoDB proposal in v0.1. | Confirmed  |
| D-02   | Cloudinary Free for images.                                     | Persistent storage outside Render.                       | Proposed   |
| D-03   | Admin at /admin on Pages; API at api.csec-astu.org.             | Same-site cookies.                                       | Proposed   |
| D-04   | Server-side sessions.                                           | Immediate revocation.                                    | Proposed   |
| D-05   | Invitation and recovery links shared manually.                  | No email dependency.                                     | Proposed   |
| D-06   | No personal profiles or contributor names in bundled JSON.      | Supports consent withdrawal.                             | Proposed   |
| D-07   | Google Sheet then bundled JSON, 4 s timeouts.                   | Cold start is about a minute.                            | Proposed   |
| D-08   | Neon Free to host PostgreSQL.                                   | No 30-day expiry or inactivity pause.                    | Proposed   |
| D-09   | Draft columns plus published_data copy.                         | Keeps live content during edits.                         | Proposed   |
| D-10   | Sheet write inside the publish request; rebuild by deploy hook. | No background worker.                                    | Proposed   |

## Appendix D. Conflicts and gaps in the supplied requirements

| **Issue**                                                                          | **Treatment**                                                  |
|------------------------------------------------------------------------------------|----------------------------------------------------------------|
| Public content must survive an outage, but forms need the backend.                 | Reading is resilient; submission fails honestly.               |
| Events must be reorderable but are naturally date ordered.                         | Manual order for featured events only.                         |
| No achievements admin module was listed.                                           | Included in homepage content management.                       |
| Homepage (Must) includes people stories; profiles are Should.                      | Block is Should and hidden when empty.                         |
| Invitation and recovery are required, but additional account management is Should. | Required of the system; screens after MVP (OQ-14).             |
| Sheets fallback versus immediate removal of content.                               | Removal status shown; manual unpublish of the Sheet if urgent. |
| Zero running cost versus production reliability.                                   | Limits documented; risk to be accepted (OQ-09).                |

## Appendix E. Visual design system

Brand personality: professional, innovative, collaborative, established,
ambitious. Balanced, spacious layouts; clear hierarchy; subtle shadows;
rounded cards; minimal purposeful animation; Lucide outline icons.
Headings use Space Grotesk; body text uses Inter.

|     |                   |          |                                                |
|-----|-------------------|----------|------------------------------------------------|
|     | **Deep Navy**     | \#101D35 | Headers, dark sections                         |
|     | **Electric Blue** | \#2563EB | Primary buttons and links on light backgrounds |
|     | **Off White**     | \#F8FAFC | Page background                                |
|     | **Dark Slate**    | \#0F172A | Body text                                      |
|     | **Teal**          | \#14B8A6 | Accent; text only on dark backgrounds          |
|     | **Light Slate**   | \#E2E8F0 | Borders and surfaces                           |

### Contrast check (calculated)

| **Foreground on background** | **Ratio** | **Use**                                        |
|------------------------------|-----------|------------------------------------------------|
| Dark Slate on Off White      | 17.06:1   | All text                                       |
| Off White on Deep Navy       | 16.07:1   | All text                                       |
| White on Electric Blue       | 5.17:1    | Button text                                    |
| Electric Blue on Off White   | 4.94:1    | Links and text                                 |
| Teal on Deep Navy            | 6.75:1    | Accent text                                    |
| Electric Blue on Deep Navy   | 3.25:1    | Large text and controls only                   |
| Teal on Off White            | 2.38:1    | Decoration only; never text or essential icons |

### Official logo

<img src="media/fb592b238148862f02d5d5fa8843231d8a0156e8.png"
title="CSEC ASTU logo" style="width:1.25in;height:1.25in"
alt="CSEC ASTU logo" />

The supplied logo is a black wordmark on a transparent background. Keep
its proportions, colour and clear space. Place it on Off White or a
white container; black on Deep Navy is nearly invisible, so on dark
sections keep the white container or use an official light variant if
CSEC provides one. Do not recolour it. An SVG version is requested for
sharp display at all sizes.

### Layout and motion

- Mobile-first single column, expanding to two or three card columns;
  consistent 8 px spacing scale.

- Clear navigation that collapses to a labelled menu button; subtle
  transitions that respect the reduced-motion setting.

- Space Grotesk headings and Inter body text, self-hosted or loaded with
  system fallbacks.

### Photography

Use authentic CSEC gallery photographs with permission. During
development use clearly labelled placeholders. Administrators can upload
and replace images.

## Appendix F. Implementation roadmap to 3 January 2027

Assumes at least two developers. Each phase ends with a deployed,
working result.

| **Date** | **Work**                                                                                                                                                                            | **Exit check**                      |
|----------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------|
| 30 Dec   | Approve decisions; repository; React and Express TypeScript projects; Prisma schema and first migration; deploy to Pages, Render and Neon; seed accounts; sign-in; Sheet read test. | Sign-in works on the deployed site. |
| 31 Dec   | Events end to end: form, image upload, draft, preview, publish, public list and detail.                                                                                             | AC-10 passes.                       |
| 1 Jan    | Reuse the pattern for divisions, projects, timeline, achievements and page content; public pages; partnership form and inquiry list.                                                | All Must content types publish.     |
| 2 Jan    | Sheet sync and status, bundled JSON, deploy hook; role and security checks; enter verified content; phone testing.                                                                  | Outage and role tests pass.         |
| 3 Jan    | Fix defects only; export database; rehearse demonstration; submit early.                                                                                                            | Release checklist signed.           |

<table>
<colgroup>
<col style="width: 100%" />
</colgroup>
<tbody>
<tr class="odd">
<td><p><strong>If time runs short, cut in this order</strong></p>
<p>1. All Should and Could items. 2. Drag-and-drop ordering (use a
number field). 3. Automatic rebuild hook (rebuild by hand). 4. Sheet
fallback, keeping bundled JSON, <strong>only with team approval</strong>
because it changes the architecture. Do not cut authentication,
authorization, draft protection or the event demonstration.</p></td>
</tr>
</tbody>
</table>

## Appendix H. Revision summary (v0.1 to v0.2)

| **Area**         | **Change**                                                                                                                                                                                                                                 |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Improved         | MVP classification and demonstration path; full use cases; fallback design and limits; publishing and security workflows; diagrams.                                                                                                        |
| Corrected        | MongoDB replaced by PostgreSQL and Prisma; live versus draft versions now modelled; invitation separated from recovery; vendor limits now from official pages; wake-up page handled as a failed API response; logo now inspected and used. |
| New requirements | FR-050 password recovery, FR-051 sessions, FR-052 publication and backup status, FR-053 removal from copies, FR-054 inquiry notes, FR-055 change password, FR-056 inquiry deletion; NFR-027 onward.                                        |
| Changed priority | FR-017 case studies Should to Must; FR-031 invitation Must to Should; notes split from FR-047 as Should (FR-054).                                                                                                                          |
| Changed wording  | FR-031, FR-032, FR-036, FR-046, FR-047 and fallback requirements; FR IDs otherwise preserved.                                                                                                                                              |
| Database         | 24 tables with keys, types, constraints, indexes and junction tables; three ER diagrams.                                                                                                                                                   |
| Architecture     | Confirmed stack; Neon proposed; authoritative store, synchronisation, timeouts and rebuild defined.                                                                                                                                        |
| Needs approval   | Appendix A, and Proposed items in Appendix C.                                                                                                                                                                                              |

## Appendix G. Review sign-off

| **Role**                   | **Name** | **Decision** | **Date** |
|----------------------------|----------|--------------|----------|
| Project lead               |          |              |          |
| Development representative |          |              |          |
| CSEC representative        |          |              |          |
