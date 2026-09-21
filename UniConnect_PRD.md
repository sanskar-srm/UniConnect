# UniConnect — Academic Social & Collaboration Network
## Product Requirements Document (PRD)
**B.Tech CSE Semester 7 Major Project**

Version 1.0 | Prepared as an implementation-ready specification

---

## Table of Contents
1. Executive Summary
2. Product Vision
3. Problem Statement
4. Target Users
5. User Personas
6. Goals
7. Non-Goals
8. Product Scope
9. Competitive / Product Inspiration Analysis
10. Core User Journeys
11. Information Architecture
12. Feature Requirements (Overview)
13–33. Detailed Feature Specifications (Feed, Q&A, Messaging, Profiles, Projects, Hackathons, Mentorship, Clubs, Events, Opportunity Board, Resource Vault, Notifications, Search, AI, Verification, Moderation, Admin)
34. Monetization Strategy
35–37. MVP / V1 / Future Scope
38–44. Technical, Database, API, Realtime, Storage, AI, Notification Architecture
45–49. Security, Scalability, Performance, Analytics, Error Handling
50–51. Testing & Deployment Strategy
52. Cost Optimization
53–54. Development Roadmap & Sprint Breakdown
55–57. Risks, Future Expansion, Success Metrics
- Final Deliverables (Priority Matrix, Permission Matrix, User Flows, ERD, Screen List, Backlog, Final MVP Definition)

---

## 1. Executive Summary

UniConnect is a mobile-first (Android + iOS) **verified academic social network** for colleges and universities. It merges four things students currently juggle across separate, unverified, and poorly-suited tools: knowledge-sharing (Reddit-style Q&A), professional networking (LinkedIn-style profiles and messaging), campus community management (club/event platforms), and lightweight student project collaboration (informal WhatsApp/Discord-based team formation).

The core differentiator is **verified university identity** layered on top of **academic content and project collaboration** — something none of the reference products (LinkedIn, Reddit, Discord, WhatsApp, Telegram, generic college apps) combine. A student's presence on UniConnect is tied to a real, verified university account, which makes questions, answers, mentorship, and teammate discovery trustworthy in a way anonymous or generic platforms cannot be.

This PRD defines an MVP buildable by a small student team in one semester on a **₹0 upfront infrastructure budget**, using React Native (Expo) for the client and Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) for the backend, with a narrowly-scoped AI layer (Gemini API free tier) added only where it delivers clear value (summarization, doubt assistance, basic moderation, basic matching).

The document also defines a V1 (post-project, production-track) scope and a Future roadmap (multi-university networking, advanced AI, monetization), explicitly separated so the Semester 7 team does not over-build.

---

## 2. Product Vision

**Vision statement:** *Every student's academic and professional journey — what they learn, build, ask, answer, and contribute — should live in one verified, university-anchored network, discoverable by the people who can actually help them: their seniors, their faculty, their clubs, and their teammates.*

UniConnect aims to become the default "second identity" for a student on campus — the place recruiters, faculty, and peers can see a verified record of what a student has actually done (questions answered, projects shipped, hackathons entered, mentorship given), rather than a resume claim with no evidence behind it.

Long-term, UniConnect aims to connect this verified identity across universities, so cross-institution collaboration (research, hackathons, inter-college clubs) becomes as easy as intra-college collaboration — without sacrificing the trust that comes from single-university verification today.

---

## 3. Problem Statement

Current student tools fail academic networking in specific, identifiable ways:

| Problem | Why existing tools fail |
|---|---|
| Doubts and knowledge get lost in noise | WhatsApp/Telegram groups are unsearchable, unthreaded, and have no reputation or "accepted answer" mechanism. |
| No verified academic identity | LinkedIn is built for post-graduation professionals; a first-year student's profile is empty and not campus-contextual. |
| Teammate discovery is informal and low-trust | "Need a React dev for hackathon" posts in WhatsApp groups reach a tiny, unverified audience with no skill filtering. |
| Club and event discovery is fragmented | Every club uses a different Instagram page/WhatsApp group; there is no unified, structured, searchable event system per university. |
| Faculty–student interaction outside class is ad hoc | Office hours and email are the only channels; there's no structured way for faculty to publish notes, answer questions publicly, or advertise research opportunities. |
| Senior–junior mentorship is accidental | It depends on personal contacts; there is no structured, discoverable mentorship system. |
| No academic-project portfolio | GitHub shows code but not context, team, or academic relevance; there is nowhere a student's full "build journey" is presented alongside peers and faculty who can vouch for it. |

---

## 4. Target Users

1. **Undergraduate students** (primary) — all years, all departments, across engineering/science/commerce colleges initially engineering-focused.
2. **Postgraduate students / research scholars** — secondary but important for the research/mentorship features.
3. **Faculty members** — content publishers, mentors, verifiers of academic legitimacy.
4. **Student club leadership (club admins)** — event organizers and community managers.
5. **University administrators** — verification authority, policy oversight, moderation escalation.
6. **Platform administrators (the dev team acting as super-admin)** — for MVP, this is the project team itself.

---

## 5. User Personas

**Persona 1 — Ananya, 2nd-year CSE student ("The Learner")**
Wants: DSA/placement prep help, wants to ask doubts without embarrassment, wants to find a hackathon team.
Pain today: Scattered WhatsApp groups, afraid to ask "basic" questions in front of seniors she doesn't know.
Primary features used: Feed, Ask a Senior, Opportunity Board, Find Teammates.

**Persona 2 — Rohan, 4th-year CSE student ("The Builder / Senior")**
Wants: Showcase his 3 shipped projects, find teammates for a hackathon, mentor juniors informally, prep for placements by helping others (reputation).
Primary features used: Build With Me, Mentorship (as mentor), Profile/reputation, Resource Vault (uploading notes).

**Persona 3 — Dr. Mehta, Associate Professor, CSE Dept ("The Faculty Mentor")**
Wants: Share lecture notes and research opportunities without email chains, answer student questions once instead of repeatedly, identify strong students for research assistantships.
Primary features used: Faculty publishing tools, Verified Faculty badge, Ask a Senior/Q&A (answering), Research Opportunities.

**Persona 4 — Priya, Club Secretary, Coding Club ("The Organizer")**
Wants: One place to publish events, manage registrations, and reach verified members of her university without relying on Instagram reach.
Primary features used: Club page, Events, Announcements, Member management.

**Persona 5 — Mr. Iyer, University Placement/IT Cell Admin ("The Gatekeeper")**
Wants: Ensure only real students/faculty from his university get verified, control what gets flagged as official.
Primary features used: Admin panel — verification queue, moderation escalation, university-wide announcements.

---

## 6. Goals

**Product goals**
- G1: Give students one verified place to ask/answer academic questions with a working accepted-answer mechanism.
- G2: Enable structured, skill-filtered teammate discovery for projects and hackathons.
- G3: Give clubs a single structured home for events/announcements/membership.
- G4: Give faculty a lightweight publishing + mentorship channel.
- G5: Build a defensible, demonstrable academic-project moat (verified identity + collaboration) distinct from LinkedIn/Reddit/Discord.

**Academic project goals**
- G6: Demonstrate real software-engineering depth (relational schema design, RLS-based authorization, realtime systems, rate limiting, recommendation logic, AI integration) sufficient for a strong Semester 7 viva.
- G7: Ship a working, deployable, demoable product within one semester on a ₹0 infrastructure budget.

---

## 7. Non-Goals (MVP)

- NG1: Not building a general-purpose social network (no meme feed, no generic influencer content).
- NG2: Not replacing the university's official LMS/ERP.
- NG3: Not implementing full multi-university cross-networking in MVP (architected for it, not built).
- NG4: Not building a full project-management tool (no Gantt charts, no Jira-style workflows).
- NG5: Not implementing payments/monetization in MVP.
- NG6: Not building a custom ML recommendation engine (rule-based matching only in MVP).
- NG7: Not supporting live video/audio calls in MVP.
- NG8: Not building native (Swift/Kotlin) apps — cross-platform React Native only.

---

## 8. Product Scope

MVP scope = single primary university per user, full social feed + Q&A, club/event system, project collaboration + hackathon teams, professional messaging, lightweight mentorship, resource vault, opportunity board, notifications, university-email verification, core moderation, and two high-value AI features (summarization + doubt assistant), with AI-assisted moderation as a stretch item. Multi-university discovery, monetization, advanced AI, and video calling are explicitly deferred (see Sections 35–37).

---

## 9. Competitive / Product Inspiration Analysis

| Product | What UniConnect borrows | What UniConnect deliberately avoids |
|---|---|---|
| **Reddit** | Threaded discussion, upvotes, accepted-answer-style highlighting, category/subreddit-like communities | Anonymity, low-trust identity, unmoderated toxicity culture |
| **LinkedIn** | Professional profile structure, message requests, connection model, verified badges | Post-graduation focus, algorithmic engagement-bait feed, heavy monetization walls |
| **Discord** | Real-time community feel, club/server-like spaces | Unsearchable chat-log knowledge, no verified identity, no structured academic profile |
| **WhatsApp/Telegram groups** | Familiarity/simplicity of "ask and get an answer fast" | No search, no threading, no reputation, no discoverability, group-size chaos |
| **Generic college management apps** | Official announcement channel concept | Rigid, admin-only, top-down; no peer-to-peer social/collaboration layer |

**The moat:** Verified university identity + academic content structure (categories, accepted answers, resource vault) + built-in project/hackathon team formation is not replicated together by any single existing product students currently use.

---

## 10. Core User Journeys

1. **Onboarding:** Download app → Sign up with university email → Email OTP verification → Select department/year → Build minimal profile (skills, interests) → Land on personalized feed (department + followed categories).
2. **Ask a doubt:** Tap Create → Question → Select category (e.g., DSA) → Write question, optional attachment → Post → Receive answers → Mark one as Accepted Answer.
3. **Find a hackathon team:** Browse "Build With Me" / Hackathon Teams → Filter by skill/tech stack → Request to join → Owner accepts → Added to project workspace.
4. **Faculty publishes notes:** Faculty account → Create Post → Type: Resource → Upload PDF/PPT → Tag department/semester/subject → Publish → Appears in Resource Vault + feed.
5. **Club posts an event:** Club Admin → Club Page → Create Event → Fill details + registration link → Publish → Followers notified → Members register/save.
6. **Messaging a senior:** Junior visits senior's profile → Send Message → If not connected, goes to senior's Message Requests → Senior accepts → Conversation opens.
7. **Mentorship request:** Junior browses "Available for Mentorship" seniors filtered by area (e.g., Placements) → Sends request with note → Senior accepts → Mentorship thread created.
8. **Reporting content:** User taps ⋯ on a post/comment/user → Report → Select reason → Submitted to moderation queue → Club/University/Platform admin reviews → Action taken.

---

## 11. Information Architecture

```
UniConnect
├── Auth & Onboarding
├── Home (Feed)
│   ├── Personalized Feed
│   ├── Category Filters
│   └── Post Detail (comments/answers)
├── Explore
│   ├── Departments
│   ├── Clubs/Communities
│   ├── Opportunity Board
│   └── Resource Vault
├── Projects
│   ├── Build With Me (discovery)
│   ├── My Projects (workspace)
│   └── Hackathon Teams
├── Messages
│   ├── Inbox (labeled conversations)
│   └── Message Requests
├── Notifications
└── Profile
    ├── My Profile (edit)
    ├── Mentorship (as mentor/mentee)
    ├── Bookmarks
    ├── Settings (privacy, notification prefs)
    └── Admin Panel (role-gated: club admin / university admin / platform admin)
```

---

## 12. Feature Requirements — Overview

The table below maps every major feature to its MVP/V1/Future status (full detail matrix is in the Final Deliverables section). Detailed specifications for each feature (purpose, user story, flows, edge cases, FRs, NFRs, data, API, UI, notifications, security, acceptance criteria) follow in Sections 17–33.

| # | Feature | MVP |
|---|---|---|
| 1 | Social Feed (posts, reactions, comments) | Yes |
| 2 | Q&A with accepted answers | Yes |
| 3 | University/Department/Club structure | Yes |
| 4 | Multi-university cross-access | Architected only |
| 5 | Professional messaging + requests | Yes |
| 6 | Student profile + basic reputation | Yes |
| 7 | Build With Me / project workspace | Yes (lightweight) |
| 8 | Hackathon team formation | Yes |
| 9 | Find Teammates (rule-based) | Yes |
| 10 | Faculty publishing tools | Yes |
| 11 | Senior-junior mentorship | Yes (lightweight) |
| 12 | Ask a Senior | Yes (folded into Q&A) |
| 13 | Events & club announcements | Yes |
| 14 | Opportunity Board | Yes |
| 15 | Academic Resource Vault | Yes |
| 16 | Notifications | Yes (core types) |
| 17 | AI: summarization, doubt assistant | Yes |
| 18 | AI: project matching, moderation | Stretch/V1 |
| 19 | University verification (email) | Yes |
| 20 | Moderation & safety | Yes (core) |
| 21 | Admin panel | Yes (basic) |
| 22 | Monetization | No (Future) |

---

## 12A. Key Product Decisions (Resolving Ambiguity)

Several requirements in the original brief were intentionally open-ended. Each is resolved below with a recommendation and rationale.

**Decision 1 — Multi-university access model**
- *Ambiguity:* How should "Primary University" vs "Other Universities" work?
- *Recommendation:* Every user has exactly one **Primary University** (verified via university email) which governs their default feed, department structure, and Q&A visibility. Users may additionally **follow** public Clubs/Communities and specific **cross-university posts/events** that have been explicitly marked public by their creators, surfaced in a separate "Cross-University" explore tab — never mixed into the home feed by default.
- *Why:* Preserves trust (home feed = verified peers only) while allowing organic cross-university discovery, and keeps MVP schema multi-tenant-ready without building full cross-university messaging/verification now.
- *Alternative considered:* Fully open network where any verified user from any university interacts freely (rejected — dilutes trust moat and is unnecessary complexity for MVP).

**Decision 2 — Follow universities or follow communities?**
- *Recommendation:* Users automatically belong to their Primary University (not "followed" — it's structural). Within it, they **follow** Departments, Clubs, and Categories individually to shape their feed. Cross-university, they can follow public Club pages only (not entire other universities) in V1+.
- *Why:* Following an entire university is too coarse to be a meaningful feed signal; club/category-level follows produce a usable personalized feed with much less engineering effort than a recommendation engine.

**Decision 3 — Faculty account differences**
- *Recommendation:* Faculty is a distinct `role` on the same `users` table (not a separate schema), unlocking: Resource-type posts with department/semester/subject tagging, a "Research Opportunity" post type, a Verified Faculty badge, and elevated moderation ability limited to their own department's content (not full admin).
- *Why:* Single-table role-based design is simpler to build/verify with RLS than parallel tables, and matches how permissions actually differ (capabilities, not identity structure).

**Decision 4 — Club permission model**
- *Recommendation:* Three club roles: **Club Admin** (create/edit club, manage members, post as club, create events), **Club Moderator** (post as club, moderate club content, cannot manage membership/roles), **Member** (interact, cannot post as club). A club is created by a verified student/faculty and approved by a University Admin before going live.
- *Why:* Prevents fake/spam club creation while keeping club-internal permission management simple (2 tiers is enough for MVP; do not build granular per-permission ACLs).

**Decision 5 — How project applications work**
- *Recommendation:* Application is a single record (`project_requests`) with a message, status (`pending/accepted/rejected`), reviewed by the project owner only (not full team vote in MVP). On accept, a trigger inserts into `project_members` and grants workspace access.
- *Why:* Keeps ownership unambiguous and avoids building a voting/consensus system nobody asked for.

**Decision 6 — Message categories: tabs or labels?**
- *Recommendation:* Implement as **labels/filters on a single inbox**, not separate hard tabs — plus one structurally separate tab: **Message Requests** (for messages from non-connections). Labels (General, Mentorship, Project, Club) are auto-applied based on context (e.g., a message sent from a project workspace is auto-labeled "Project") and are filterable via a dropdown, not permanently siloed.
- *Why:* Separate hard tabs fragment attention and are known to reduce reply rates in messaging products (LinkedIn moved away from rigid folder-tabs for this reason); filterable labels keep one inbox but preserve findability. Message Requests remains a true separate tab because it is a trust/consent boundary, not just an organizational one.

**Decision 7 — How reputation should work (MVP)**
- *Recommendation:* A single visible **Contribution Score** = weighted sum of (accepted answers × 5) + (helpful upvotes received × 1) + (projects completed × 3) + (mentorship sessions given × 2). No decay, no complex leaderboard tiers in MVP — just badges at score thresholds (Bronze/Silver/Gold Contributor). Full badge taxonomy and decay/leaderboard logic deferred to V1.
- *Why:* A single transparent formula is easy to build, easy to explain in a viva, and avoids the trap of over-engineering a gamification system nobody has validated yet.

**Decision 8 — How content ranking should work (MVP)**
- *Recommendation:* Feed ranking = reverse-chronological within followed categories/departments/clubs, with a light boost for posts from followed users and posts with recent engagement in the last 48 hours (simple recency-decayed engagement score computed at query time, not a trained ranking model).
- *Why:* A trained ranking model is unjustifiable complexity for a Semester 7 MVP with limited data; a transparent formula is demoable and still meaningfully better than pure chronological.

**Decision 9 — Which features belong in MVP**
- *Recommendation:* See Section 35 (MVP Scope) for the authoritative list. Guiding rule applied throughout: if a feature requires either (a) a second verified-trust system, (b) real-time video/voice, (c) payments, or (d) a trained ML model, it is excluded from MVP by default unless there is no simpler substitute.

---

## 13–33. Detailed Feature Specifications

Each feature below follows: Purpose → User Story → Actors → Preconditions → Main Flow → Alternative Flows → Edge Cases → Functional Requirements (FR) → Non-Functional Requirements (NFR) → Data Required → API Requirements → UI Requirements → Notifications → Security → Acceptance Criteria.

### 17. Social Feed

**Purpose:** Central hub for all academic content — questions, posts, resources, achievements, project updates.
**User Story:** As a student, I want to post and browse categorized academic content so I can learn from and contribute to my university community.
**Actors:** Student, Faculty, Club Admin (posting as club).
**Preconditions:** User is authenticated and has a verified Primary University.

**Main Flow**
1. User taps Create → selects post type (Text, Image, Video, Question, Note/PDF/PPT, Poll, Project Update, Achievement, Link).
2. User writes content, selects one or more Categories (DSA, Web Dev, AI/ML, Placements, etc.), attaches media if applicable.
3. User selects visibility (Public to university / Department only / Club only).
4. User publishes → post appears in relevant feeds (home, category, department, club).

**Alternative Flows**
- A1: User saves post as draft instead of publishing.
- A2: User schedules post (V1, not MVP).

**Edge Cases**
- Empty text + no media → block submission with inline error.
- File exceeds size limit (25MB MVP cap) → reject with clear message and compression suggestion.
- Network drop mid-upload → retry queue, do not lose draft.
- User posts to a department they don't belong to → blocked at RLS level.

**Functional Requirements**
- FR-POST-001: Authenticated users shall be able to create a post with a type from {text, image, video, question, note, pdf, ppt, poll, project_update, achievement, link}.
- FR-POST-002: The system shall require at least one Category tag per post before publish is allowed.
- FR-POST-003: Users shall be able to like/react, comment, reply to comments, bookmark, share, and report any post visible to them.
- FR-POST-004: Question-type posts shall support marking exactly one comment as "Accepted Answer" by the post author.
- FR-POST-005: Users shall be able to upvote individual answers/comments independently of the post's own reaction.
- FR-POST-006: Users shall be able to follow other users and follow Clubs/Communities to affect their feed composition.
- FR-POST-007: The system shall support video uploads capped at 60 seconds and 50MB in MVP.

**Non-Functional Requirements**
- NFR-POST-001: Feed initial load shall render first 10 posts within 2 seconds on a typical 4G connection.
- NFR-POST-002: Pagination shall use cursor-based infinite scroll (not offset) for performance at scale.

**Data Required:** `posts`, `post_media`, `comments`, `reactions`, `bookmarks`, `post_categories`, `user_follows`.

**API Requirements:** `createPost`, `getFeed(filters, cursor)`, `getPostDetail(postId)`, `addComment`, `addReaction`, `markAcceptedAnswer`, `bookmarkPost`, `reportPost`, `followUser`, `followClub`.

**UI Requirements:** Composer with type selector, category chip picker, media preview, character counter; feed card variants per post type; post detail screen with threaded comments.

**Notifications:** New comment on your post, new reaction (batched), your answer accepted, reply to your comment.

**Security:** RLS restricts post visibility by university_id and department_id/club_id; media upload virus/type scanning via Supabase Edge Function before serving.

**Acceptance Criteria**
- AC1: Given a logged-in verified student, when they submit a Question post with a category and no media, the post is created and visible in the relevant category feed within 2 seconds.
- AC2: Given a Question post with 3 answers, when the author taps "Accept" on one answer, that answer is visually marked Accepted and the answerer receives a notification.
- AC3: Given a post visible only to Department X, a user from Department Y cannot fetch it via API (verified by RLS test).

---

### 18. Discussion & Q&A ("Ask a Senior" folded in)

**Purpose:** Structured question-and-answer knowledge base distinct from casual posts, searchable by category.
**User Story:** As a junior, I want to ask seniors/faculty specific academic or career questions and get a trustworthy, marked answer.
**Actors:** Student (asker/answerer), Faculty (answerer), Senior (answerer).

**Main Flow:** Same as Post creation with type=Question, additionally tagged optionally as "Ask a Senior" if the asker wants senior-only visibility priority (a filter, not a hard restriction — anyone can still answer).

**Functional Requirements**
- FR-QA-001: Questions shall support a dedicated "Ask a Senior" toggle that boosts visibility to users tagged as 3rd/4th-year or Faculty in the relevant department, without hiding the question from others.
- FR-QA-002: Answers shall be sortable by Most Upvoted, Newest, and Accepted-first (default).
- FR-QA-003: Only the original asker may mark an Accepted Answer; marking is reversible within 24 hours.

**Edge Cases:** Duplicate question detection (V1 — AI-assisted "similar questions" suggestion at compose time is MVP-feasible using simple keyword/category match, not embeddings).

**Acceptance Criteria:** Given a question tagged "Ask a Senior" in the CSE department, users with year ∈ {3,4} or role=faculty in CSE see it flagged/boosted in their feed within their next feed refresh.

---

### 19. Messaging

**Purpose:** Professional 1:1 (and later group) messaging with a consent boundary for unknown senders.
**User Story:** As a student, I want to message a senior/faculty/teammate without spam reaching me from strangers.

**Main Flow**
1. User visits a profile → taps Message.
2. If no prior conversation and users don't follow each other, the message routes to the recipient's **Message Requests**.
3. Recipient can Accept (moves to main Inbox, both can now message freely), Reject, or Block.
4. If users are mutual followers or already connected (e.g., accepted project teammates), message goes directly to Inbox.

**Functional Requirements**
- FR-CHAT-001: The system shall route a first-time message from a non-connected user into `message_requests` instead of the main inbox.
- FR-CHAT-002: Recipients shall be able to Accept, Reject, Block, or Report a message request.
- FR-CHAT-003: Accepted conversations shall be auto-labeled based on origin context: General, Project, Mentorship, Club, or Faculty — label is stored per-conversation and user-editable.
- FR-CHAT-004: Users shall be able to mute, mark unread, search, and archive conversations.
- FR-CHAT-005: Blocking a user shall prevent all future messages and hide both users from each other's search results.

**Non-Functional Requirements:** Message delivery latency <1s via Supabase Realtime under normal load; messages persisted before delivery confirmation (at-least-once delivery).

**Data Required:** `conversations`, `conversation_members`, `messages`, `message_requests`, `blocked_users`.

**API Requirements:** `sendMessage`, `getConversations`, `getMessages(conversationId, cursor)`, `acceptRequest`, `rejectRequest`, `blockUser`, `muteConversation`.

**UI Requirements:** Inbox list with label filter chips, unread badges, Message Requests as a distinct top tab/banner, chat screen with typing indicator (Realtime presence, MVP-feasible).

**Notifications:** New message, new message request (distinct notification type so it doesn't get lost).

**Security:** RLS ensures only conversation members can read messages; blocked users cannot create new conversation rows; rate limit message sends (e.g., max 20 new message-requests/hour) to curb spam.

**Acceptance Criteria:** Given User A has never interacted with User B, when A sends B a first message, it appears in B's Message Requests (not Inbox) and A sees a "Request sent" state until B responds.

---

### 20. Profiles

**Purpose:** Verified academic/professional identity and portfolio.
**Functional Requirements**
- FR-PROF-001: Profile shall display Name, Photo, University, Department, Year, Bio, Skills, Interests, Projects, Hackathons, Achievements, Certifications, GitHub/LinkedIn/Portfolio links, and Contribution Score.
- FR-PROF-002: Skills shall be selected from a curated, searchable tag list (not free text) to enable reliable matching (Find Teammates).
- FR-PROF-003: Faculty profiles shall additionally display a Verified Faculty badge, Department, and Research Interests.
- FR-PROF-004: Contribution Score shall be computed per Decision 7 (Section 12A) and recalculated on relevant events (answer accepted, upvote received, project completed, mentorship session logged).
- FR-PROF-005: Users shall be able to set profile visibility per section (e.g., hide contact links from non-connections).

**Data Required:** `users`, `user_skills`, `skills`, `certifications`, `user_achievements`.
**Acceptance Criteria:** Given a student adds "React Native" as a skill, it appears immediately in their profile and becomes searchable/filterable in Find Teammates within the same session.

---

### 21. Project Collaboration ("Build With Me")

**Purpose:** Publish and discover student-led project opportunities with a lightweight workspace.
**User Story:** As a student with an idea, I want to recruit teammates by skill and manage the project in one place without adopting a heavyweight PM tool.

**Main Flow**
1. Student creates a Project: title, description, tech stack, roles needed (skill-tagged), team size cap, status.
2. Project appears in "Build With Me" discovery feed, filterable by skill/tech stack/status.
3. Interested students tap Request to Join with an optional message.
4. Owner reviews requests in a queue, Accepts/Rejects.
5. On accept, applicant is added to `project_members` and gains access to the Project Workspace (description, team list, simple task checklist, links, GitHub repo, deadlines, update posts).

**Functional Requirements**
- FR-PROJECT-001: Authenticated users shall be able to create a project listing containing title, description, required skills (multi-select), tech stack, team size, and status (`open`, `in_progress`, `completed`, `closed`).
- FR-PROJECT-002: Authenticated users shall be able to submit a project collaboration request containing a message. The project owner shall be able to accept or reject the request. Once accepted, the applicant shall be added to the `project_members` table and granted access to the project workspace.
- FR-PROJECT-003: The workspace shall support a flat task list (task name, assignee, done/not-done) — no sub-tasks, no Gantt/Kanban board, no sprint concept.
- FR-PROJECT-004: Project owners shall be able to post Project Update posts visible to followers of the project, distinct from workspace-internal task updates.
- FR-PROJECT-005: Team size shall be enforced — once `member_count = team_size`, new join requests are auto-rejected with a "team full" message (owner can still manually override to raise the cap).

**Edge Cases:** Owner leaves/deletes account → project ownership must transfer to next-longest member or be marked "unowned/archived," never silently deleted while active members remain.

**Data Required:** `projects`, `project_members`, `project_requests`, `project_tasks`, `project_skills_required`.
**API Requirements:** `createProject`, `getProjects(filters)`, `requestToJoin`, `respondToRequest`, `getWorkspace(projectId)`, `createTask`, `toggleTask`, `postProjectUpdate`.
**Notifications:** New join request, request accepted/rejected, task assigned, project update from a followed project.
**Security:** Only members can access workspace detail; only owner can accept/reject requests and delete the project; RLS enforced on `project_tasks` and `project_members`.

**Acceptance Criteria:** Given a project with team_size=5 and 5 accepted members, when a 6th user requests to join, the request is automatically marked "rejected — team full" and the requester is notified with that reason.

---

### 22. Hackathon Team Formation

**Purpose:** Time-boxed variant of project collaboration specifically for hackathons.
**Functional Requirements**
- FR-HACK-001: Users shall be able to create a Hackathon Team listing with hackathon name, deadline (registration/team-lock date), required skills, existing members, and a short project idea.
- FR-HACK-002: Hackathon Team listings shall auto-archive (move out of active discovery) after the stated deadline passes.
- FR-HACK-003: Join requests follow the identical accept/reject flow as FR-PROJECT-002, reusing the same `project_requests` table with a `type=hackathon` discriminator rather than a duplicate schema.

**Data Required:** Reuses `projects` table with `category='hackathon'` and adds `hackathon_deadline`, `hackathon_name` fields — avoids a parallel schema.
**Acceptance Criteria:** Given a hackathon team with deadline of 2026-09-10, on 2026-09-11 the listing no longer appears in active "Find a Hackathon Team" discovery but remains visible in the owner's "My Projects" as archived.

---

### 23. Find Teammates

**Purpose:** Rule-based discovery of compatible collaborators.
**Functional Requirements**
- FR-MATCH-001: Users shall be able to search for potential teammates filtered by Skill, Department, University, Year, and stated Collaboration Interest (open to projects/hackathons — a profile toggle).
- FR-MATCH-002: When a project owner posts required skills, the system shall surface a ranked list of candidate students whose `user_skills` overlap, ranked by (a) number of overlapping skills, (b) Contribution Score, (c) recency of activity — a deterministic scoring formula, not a trained model.
- FR-MATCH-003: Suggested candidates shall be presented as an "Invite to Apply" list; the owner may send a direct invite notification rather than waiting for the candidate to discover the listing organically.

**Acceptance Criteria:** Given a project requiring skills {React Native, Firebase}, when the owner opens "Suggested Teammates," the top-ranked candidate has the highest count of matching skills among all users with `open_to_projects=true` in the same university.

---

### 24. Mentorship

**Purpose:** Lightweight structured senior/faculty → junior mentorship.
**Functional Requirements**
- FR-MENTOR-001: Seniors/faculty shall be able to toggle "Available for Mentorship" and select one or more Expertise Areas (DSA, Web Dev, App Dev, AI/ML, Placements, Research, Projects).
- FR-MENTOR-002: Juniors shall be able to browse available mentors filtered by Expertise Area and send a Mentorship Request with a short message.
- FR-MENTOR-003: Mentors shall Accept/Reject requests; on accept, a dedicated labeled conversation (label=Mentorship) is created automatically.
- FR-MENTOR-004: Mentorship status shall be tracked as `pending`, `active`, `completed` and displayed on both parties' profiles (mentee count / mentor name) once active.

**Data Required:** `mentorship_requests`, extends `users` with `is_mentor`, `mentor_areas[]`.
**Acceptance Criteria:** Given a senior with `is_mentor=true` and area `Placements`, a junior filtering mentors by "Placements" sees that senior in results and can send exactly one pending request at a time to them (duplicate pending requests blocked).

---

### 25. Clubs & Communities

**Purpose:** Structured home for student organizations.
**Functional Requirements**
- FR-CLUB-001: A verified student or faculty shall be able to submit a Club creation request (name, description, category, leadership list) which requires University Admin approval before the club page goes live.
- FR-CLUB-002: Club pages shall display description, members, posts, events, announcements, resources, registration links, and a leadership/team list.
- FR-CLUB-003: Club Admins shall be able to promote members to Club Moderator, remove members, and post as the club identity (distinct from posting as themselves).
- FR-CLUB-004: Users shall be able to join/follow a club; club admins may configure a club as open-join or request-to-join.

**Data Required:** `clubs`, `club_members`, `club_roles`.
**Acceptance Criteria:** Given a pending club creation request, it does not appear in Explore → Clubs until a University Admin approves it; upon approval it becomes discoverable within one feed refresh cycle.

---

### 26. Events

**Purpose:** Structured event publishing and RSVP for clubs/departments/faculty.
**Functional Requirements**
- FR-EVENT-001: Club Admins/Faculty shall be able to create an event with name, description, date/time, venue, organizer, registration URL, banner image, capacity, and tags.
- FR-EVENT-002: Users shall be able to Register, Mark Interested, Save, and (MVP) receive a local device reminder before the event start time.
- FR-EVENT-003: If `capacity` is set and registrations reach capacity, further registration attempts shall be blocked with a "Event full" message and offered a waitlist toggle (V1) — MVP simply blocks with the message.
- FR-EVENT-004: Publishing an event shall trigger a push notification to followers of the organizing club/department.

**Data Required:** `events`, `event_registrations`.
**Acceptance Criteria:** Given an event with capacity=100 and 100 registrations, the 101st registration attempt is blocked and the user is shown "This event is full."

---

### 27. Opportunity Board

**Purpose:** A distinct, non-social-feed section for internships, hackathons, research, scholarships, competitions, ambassador programs, open-source, workshops, conferences.
**Functional Requirements**
- FR-OPP-001: Verified Faculty, Club Admins, and University Admins shall be able to post an Opportunity with type (from the list above), title, description, external link, deadline, and eligibility tags.
- FR-OPP-002: Opportunities shall be listed in their own tab (not the main feed), filterable by type and deadline, sorted by soonest-deadline-first by default.
- FR-OPP-003: Expired opportunities (past deadline) shall be automatically hidden from default views but remain accessible via an "Expired" filter for reference.

**Data Required:** `opportunities` (separate table from `posts` to keep feed logic clean, per the brief's instruction to clearly separate this content).
**Acceptance Criteria:** Given an opportunity with a deadline in the past, it does not appear in the default Opportunity Board list but does appear when the user explicitly selects "Show expired."

---

### 28. Academic Resource Vault

**Purpose:** Organized, searchable repository of notes/PPTs/PDFs/papers by University → Department → Semester → Subject.
**Functional Requirements**
- FR-RES-001: Faculty (primary) and students (secondary, flagged for review) shall be able to upload a resource tagged with Department, Semester, and Subject.
- FR-RES-002: The Vault shall support search by subject/keyword and filter by Department/Semester/Resource-type (Notes, PPT, PDF, Previous Year Paper, Lab Manual, Research Paper).
- FR-RES-003: Student-uploaded resources shall be marked "Community Upload" (visually distinct from Faculty-uploaded "Verified") to preserve trust signal.
- FR-RES-004: Duplicate-looking uploads (same subject + very similar title) shall show a soft warning to the uploader before submission (simple string-similarity check, not full dedup).

**Data Required:** `resources`, `resource_categories` (dept/semester/subject taxonomy).
**Acceptance Criteria:** Given a resource tagged Department=CSE, Semester=5, Subject=Operating Systems, it is discoverable by navigating CSE → Semester 5 → Operating Systems, and by searching "Operating Systems" from the Vault search bar.

---

### 29. Notifications

**Purpose:** Timely, non-overwhelming updates.
**Functional Requirements**
- FR-NOTIF-001: The system shall generate notifications for: likes, comments, replies, accepted answers, message requests, messages, project join requests, mentorship requests, club announcements, events, event reminders, and university announcements.
- FR-NOTIF-002: Users shall be able to configure notification preferences per category (on/off, and push vs in-app-only) in Settings.
- FR-NOTIF-003: Low-priority notifications (likes) shall be batched ("Ananya and 4 others liked your post") rather than sent individually to reduce noise.
- FR-NOTIF-004: High-priority notifications (message requests, mentorship requests, accepted answers, event reminders) shall always be sent individually and support push delivery even if in-app-only is otherwise preferred for other categories.

**Data Required:** `notifications`, `notification_preferences`.
**Acceptance Criteria:** Given a user disables push for "Likes" but keeps push for "Messages," a new like generates only an in-app notification while a new message generates both in-app and push.

---

### 30. Search

**Purpose:** Unified discovery across posts, users, clubs, events, resources, projects.
**Functional Requirements**
- FR-SEARCH-001: A global search bar shall query across Posts, Users, Clubs, Events, Resources, and Projects, returning grouped, tabbed results.
- FR-SEARCH-002: Search shall use Postgres full-text search (`tsvector`/`tsquery`) with GIN indexes — no external search service required for MVP.
- FR-SEARCH-003: Results shall be scoped to the user's Primary University by default, with an explicit toggle to include Cross-University public content.

**Acceptance Criteria:** Given a search for "operating systems," results include matching Resource Vault entries, matching posts tagged Academics/DSA containing the phrase, and no results from outside the user's university unless the cross-university toggle is enabled.

---

### 31. AI Features

See full detail in Section 43 (AI Architecture). Summary of MVP-included features:
- **AI Post/Thread Summarization** — summarizes long comment threads (>15 comments) on demand via a "Summarize thread" button.
- **AI Doubt Assistant** — an optional AI-generated draft answer shown to the asker (clearly labeled "AI-suggested, not a human answer") while waiting for real answers, never replacing the accepted-answer mechanism.
- **AI Project Matching** (stretch/V1) — enhances Section 23's rule-based scoring with a semantic-similarity re-rank if time permits; MVP ships without it and functions correctly without it (rule-based only).
- **AI Moderation** (stretch/V1) — flags likely spam/toxic content for human review; MVP may ship a minimal keyword/regex-based pre-filter as a non-AI fallback that satisfies the same requirement at zero cost.

**Functional Requirements**
- FR-AI-001: The system architecture shall allow any AI feature to be disabled via a feature flag without breaking core functionality (feed, Q&A, messaging, projects, clubs, events must all function with AI fully off).
- FR-AI-002: AI-generated content shall always be visually labeled as AI-generated and never presented as coming from a human user.

---

### 32. Verification

**Purpose:** Establish trust via confirmed university affiliation.
**Recommended MVP approach:** **University email domain verification** (e.g., `@nitk.edu.in`) via OTP at signup, combined with a manual **University Admin approval queue** for edge cases (personal-email students, faculty without a standard domain pattern, club creation). Full document-upload ID verification is explicitly deferred to V1 as it requires manual review capacity the student team doesn't have.

**Functional Requirements**
- FR-VERIFY-001: Signup shall require a university email address; the system shall send a 6-digit OTP valid for 10 minutes.
- FR-VERIFY-002: On successful OTP verification, the user is auto-assigned `verified_student` or `verified_faculty` status based on a pre-seeded domain-to-university mapping and, where determinable, an email pattern (e.g., faculty subdomain or a manually maintained faculty-email list per university).
- FR-VERIFY-003: Users without a matching university-domain email shall be routed to a manual verification queue reviewed by a University Admin (upload student ID photo as supporting evidence).
- FR-VERIFY-004: Club verification requires University Admin approval per Decision 4 (Section 12A).
- FR-VERIFY-005: Verified badges (Verified Student, Verified Faculty, Verified Club) shall be visually distinct and shown on profile and next to name in posts/comments.

**Security:** OTP codes hashed at rest, rate-limited (max 5 requests/hour per email), single-use.
**Acceptance Criteria:** Given a signup with a recognized university email domain, the user receives Verified Student status automatically within seconds of OTP confirmation, with no manual review step.

---

### 33. Moderation & Safety

**Purpose:** Keep the platform safe, trustworthy, and low-toxicity.
**Functional Requirements**
- FR-MOD-001: Users shall be able to Report a post, comment, or user with a reason selected from a fixed list (Spam, Harassment, Inappropriate Content, Academic Dishonesty, Fake Account, Other).
- FR-MOD-002: Users shall be able to Block another user (prevents messaging and hides content from each other) and Mute (hides content without notifying the muted user).
- FR-MOD-003: Reports shall enter a moderation queue visible to the relevant scope of admin: Club Admin (club content only), University Admin (all university content), Platform Admin (everything, escalation path).
- FR-MOD-004: Admins shall be able to take actions: Dismiss report, Remove content, Warn user, Suspend user (time-boxed), Ban user (permanent, Platform Admin only).
- FR-MOD-005: A banned-words filter shall auto-flag (not auto-delete) posts/comments containing terms from a maintained list, routing them to the moderation queue pre-emptively.
- FR-MOD-006: Rate limiting shall apply to post creation (max 10/hour), comments (max 30/hour), and message requests (max 20/hour) per user to curb spam/abuse.
- FR-MOD-007: All moderation actions shall be logged immutably in `moderation_actions` with actor, target, reason, and timestamp for accountability/audit.

**Roles & Permissions:** See Section "User Role Permission Matrix" in Final Deliverables.

**Acceptance Criteria:** Given a post flagged by 3 independent reports, it is automatically surfaced at the top of the University Admin's moderation queue (priority sort by report count) without being auto-removed.

---

## 33A. Admin Panel

A single role-gated admin surface within the app (not a separate web dashboard for MVP, to save build time) exposing different views based on role:

- **Club Admin view:** Club member management, club content moderation queue, event/announcement creation.
- **University Admin view:** Verification queue (manual reviews), club approval queue, university-wide moderation queue, university-wide announcement broadcast.
- **Platform Admin view (dev team):** All of the above across universities, user ban authority, system health basics (report volume, active users) — minimal analytics only, no BI tooling in MVP.

**Functional Requirements**
- FR-ADMIN-001: Admin views shall be accessible from the Profile tab only for users whose role grants admin scope (RLS + client-side route guard).
- FR-ADMIN-002: University Admins shall be able to post a University Announcement that appears pinned at the top of every relevant user's feed and triggers a high-priority notification.

---

## 34. Monetization / Subscription Strategy (Future — Not MVP)

Monetization is explicitly excluded from the Semester 7 MVP per NG5, but a realistic future model is defined so the architecture doesn't foreclose it:

| Tier | Target | Included |
|---|---|---|
| **Free (core)** | All verified students/faculty | Full home-university experience: feed, Q&A, messaging, projects, clubs, events, resource vault, mentorship |
| **UniConnect Plus** (future, per-user) | Power users, final-years, placement prep | Advanced profile analytics (who viewed your profile), advanced Find-Teammates filters, priority AI features (unlimited summarization/doubt assistant), cross-university networking access |
| **University Institutional Plan** (future, per-institution) | University administration | Official verified announcement channel, analytics dashboard for admins, custom branding for the university's space, dedicated support |

**Principle:** Never paywall core academic knowledge-sharing (feed, Q&A, resource vault) or core safety/moderation features — monetization sits only on convenience/analytics/cross-university layers.

---

## 35. MVP Scope (Semester 7)

**Build:**
- Auth: university email OTP verification, login/signup, profile creation.
- University/Department structure (single primary university per user).
- Social feed: all post types, reactions, comments, replies, bookmarks, share, report, follow user/club.
- Q&A: accepted answer mechanism, upvote, "Ask a Senior" boost toggle.
- Messaging: 1:1 chat, message requests, block/mute/report, auto-labels.
- Profile: full field set, skills (curated tags), Contribution Score (simple formula), badges (3 tiers).
- Build With Me: project listings, join requests, lightweight workspace (description, members, flat task list, links, GitHub link, deadlines), project updates.
- Hackathon Teams: reusing project schema with deadline/auto-archive.
- Find Teammates: rule-based skill-overlap ranking.
- Faculty tools: resource upload, research opportunity posts, Verified Faculty badge, answering Q&A.
- Mentorship: availability toggle, expertise areas, request/accept, auto-labeled conversation.
- Clubs: creation request + University Admin approval, club page, roles (Admin/Moderator/Member), posts, events.
- Events: creation, register/interested/save, local reminders, capacity cap.
- Opportunity Board: separate tab, type-tagged, deadline sort, auto-hide expired.
- Resource Vault: Dept → Semester → Subject taxonomy, search/filter, Verified vs Community Upload labeling.
- Notifications: all core types, per-category preferences, batching for likes.
- Search: Postgres full-text search across posts/users/clubs/events/resources/projects, scoped to primary university.
- AI: thread summarization, doubt assistant (both via Gemini free tier, feature-flagged).
- Verification: email-domain auto-verification + manual queue fallback.
- Moderation: report/block/mute, banned-words pre-filter, rate limiting, admin action log, role-scoped moderation queues.
- Admin panel: in-app, role-gated, basic queues + announcement broadcast.

**Explicitly exclude from MVP:**
- Multi-university cross-networking (beyond architecture readiness).
- Monetization/payments of any kind.
- Video/voice calling.
- Trained ML recommendation/ranking models.
- AI-based moderation as the primary mechanism (keyword pre-filter is the MVP baseline; AI moderation is a stretch add-on only if time remains).
- Kanban/Gantt-style project management.
- Push notification infra beyond Expo/FCM basics (no custom notification server).
- Waitlists for full events (hard block instead).
- Group messaging (1:1 only in MVP).
- Native iOS/Android codebases (Expo cross-platform only).

## 36. V1 Scope (Post-Project, Production-Track)

- Group messaging and voice notes.
- Event waitlists, calendar sync (Google/Apple Calendar).
- Expanded badge system with decay and leaderboards.
- Document-based (ID upload) verification path.
- Cross-university public club/event discovery (read-only interaction).
- AI project matching (semantic re-rank), AI-assisted moderation (toxicity/spam classifier).
- Admin web dashboard (separate from mobile app) with real analytics.
- Resource Vault versioning and duplicate detection via embeddings.
- Push notification digest emails.

## 37. Future Roadmap

- Full cross-university networking and messaging (with appropriate trust/verification extensions).
- UniConnect Plus subscription and Institutional Plans (Section 34).
- Video/voice calling for mentorship and project teams.
- Trained recommendation model for feed ranking and teammate matching, once sufficient interaction data exists.
- Public API for university IT systems / integration with LMS.
- Alumni network extension (post-graduation identity continuity).
- Native performance optimizations if React Native becomes a bottleneck at scale.

---

## 38. Technical Architecture

**High-level architecture**

```
┌─────────────────────────────┐
│   React Native (Expo) App   │  Android + iOS, single codebase
│  - Navigation (React Nav)   │
│  - State (Zustand/Redux)    │
│  - Supabase JS client       │
└──────────────┬───────────────┘
               │ HTTPS / WSS
┌──────────────▼───────────────────────────────────────────┐
│                        Supabase                           │
│  ┌─────────────┐ ┌───────────┐ ┌─────────────┐ ┌────────┐ │
│  │ PostgreSQL  │ │  Auth     │ │  Storage    │ │Realtime│ │
│  │ (RLS)       │ │ (email    │ │ (media,     │ │(chat,  │ │
│  │             │ │  OTP)     │ │  resources) │ │notifs) │ │
│  └─────────────┘ └───────────┘ └─────────────┘ └────────┘ │
│  ┌───────────────────────────────────────────────────┐   │
│  │ Edge Functions (Deno)                              │   │
│  │ - AI proxy (Gemini calls, key hidden server-side)  │   │
│  │ - Moderation pre-filter                            │   │
│  │ - Notification dispatch (Expo/FCM push)            │   │
│  │ - Scheduled jobs (archive expired opportunities,   │   │
│  │   hackathon auto-archive, contribution recompute)  │   │
│  └───────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────┘
               │
       ┌───────▼────────┐        ┌──────────────────┐
       │ Gemini API      │        │ Expo Push / FCM   │
       │ (server-side)   │        │ (push delivery)   │
       └─────────────────┘        └──────────────────┘
```

**Key architectural principles**
- **No custom backend server.** All business logic lives in Postgres (RLS + functions/triggers) and Supabase Edge Functions — avoids hosting a Node/Express server, keeping infra cost at zero.
- **AI is isolated behind Edge Functions.** The mobile app never calls Gemini directly; the API key lives only server-side. AI features are behind a feature flag table (`feature_flags`) so any AI feature can be toggled off without a redeploy.
- **Realtime is used surgically** — only for chat messages and live notification badges, not for the entire feed (feed uses pull-to-refresh/pagination to control read cost).
- **Storage is bucketed by content type** (`avatars`, `post-media`, `resources`, `event-banners`) with per-bucket size/type policies to control cost (Section 52).

---

## 39. Database Architecture

Relational PostgreSQL schema (Supabase). All tables use `uuid` primary keys (`gen_random_uuid()`) and `created_at`/`updated_at` timestamps unless noted. Foreign keys use `ON DELETE CASCADE` where child rows are meaningless without the parent, and `ON DELETE SET NULL`/soft-delete where history must be preserved (e.g., moderation logs).

### Core identity & structure

**universities**
- PK: `id`
- Fields: `name`, `domain` (e.g., nitk.edu.in), `city`, `logo_url`, `status` (active/pending)
- Indexes: unique on `domain`

**departments**
- PK: `id`; FK: `university_id → universities.id`
- Fields: `name`, `code`
- Indexes: `(university_id, name)`

**users**
- PK: `id` (mirrors `auth.users.id`)
- FK: `university_id → universities.id`, `department_id → departments.id`
- Fields: `full_name`, `avatar_url`, `role` (student/faculty/club_admin_flag is separate/university_admin/platform_admin), `year` (nullable, students only), `bio`, `github_url`, `linkedin_url`, `portfolio_url`, `is_mentor` (bool), `mentor_areas` (text[]), `open_to_projects` (bool), `contribution_score` (int, denormalized/cached), `verification_status` (verified/pending/rejected), `is_faculty_verified` (bool), `created_at`
- Indexes: `(university_id, department_id)`, GIN on `mentor_areas`

**skills**
- PK: `id`; Fields: `name`, `category` (curated taxonomy)

**user_skills**
- PK: `(user_id, skill_id)` composite; FKs to `users`, `skills`

### Content

**posts**
- PK: `id`; FK: `author_id → users.id`, `university_id`, `department_id` (nullable), `club_id` (nullable)
- Fields: `type` (text/image/video/question/note/pdf/ppt/poll/project_update/achievement/link), `content` (text), `visibility` (university/department/club), `is_ask_a_senior` (bool), `accepted_answer_id` (nullable FK → comments.id), `search_vector` (tsvector, generated column), `created_at`
- Indexes: GIN on `search_vector`, `(university_id, department_id)`, `(club_id)`, `(type)`

**post_categories** (junction: many-to-many since a post can have multiple category tags)
- PK: `(post_id, category)`; `category` is an enum (DSA, WebDev, AppDev, AIML, CyberSecurity, Cloud, Research, Placements, Hackathons, Projects, Academics, Events, General)

**post_media**
- PK: `id`; FK: `post_id`; Fields: `url`, `type` (image/video/pdf/ppt), `size_bytes`, `order_index`

**comments**
- PK: `id`; FK: `post_id`, `author_id`, `parent_comment_id` (nullable, self-referencing for replies)
- Fields: `content`, `upvote_count` (denormalized), `created_at`
- Indexes: `(post_id)`, `(parent_comment_id)`

**reactions**
- PK: `(user_id, target_type, target_id)` composite; Fields: `target_type` (post/comment), `reaction_type` (like/upvote)

**bookmarks**
- PK: `(user_id, post_id)`

**user_follows**
- PK: `(follower_id, followed_type, followed_id)`; `followed_type` (user/club/category)

### Projects & Hackathons

**projects**
- PK: `id`; FK: `owner_id → users.id`, `university_id`
- Fields: `title`, `description`, `tech_stack` (text[]), `team_size`, `member_count` (denormalized), `status` (open/in_progress/completed/closed), `category` (project/hackathon), `hackathon_name` (nullable), `hackathon_deadline` (nullable, timestamptz), `github_url`
- Indexes: `(university_id, category, status)`, GIN on `tech_stack`

**project_skills_required**
- PK: `(project_id, skill_id)`

**project_members**
- PK: `(project_id, user_id)`; Fields: `role_label` (e.g., "Backend Developer"), `joined_at`

**project_requests**
- PK: `id`; FK: `project_id`, `applicant_id`; Fields: `message`, `status` (pending/accepted/rejected), `reviewed_at`
- Indexes: `(project_id, status)`

**project_tasks**
- PK: `id`; FK: `project_id`, `assignee_id` (nullable); Fields: `title`, `is_done` (bool), `due_date` (nullable)

### Messaging

**conversations**
- PK: `id`; Fields: `label` (general/project/mentorship/club/faculty), `is_request` (bool), `created_at`

**conversation_members**
- PK: `(conversation_id, user_id)`; Fields: `unread_count`, `is_muted`, `last_read_at`

**messages**
- PK: `id`; FK: `conversation_id`, `sender_id`; Fields: `content`, `sent_at`
- Indexes: `(conversation_id, sent_at)`

**message_requests**
- PK: `id`; FK: `conversation_id`, `from_user_id`, `to_user_id`; Fields: `status` (pending/accepted/rejected)

**blocked_users**
- PK: `(blocker_id, blocked_id)`

### Clubs & Events

**clubs**
- PK: `id`; FK: `university_id`, `created_by → users.id`
- Fields: `name`, `description`, `category`, `logo_url`, `status` (pending/approved/rejected), `join_mode` (open/request)

**club_members**
- PK: `(club_id, user_id)`; Fields: `role` (admin/moderator/member)

**events**
- PK: `id`; FK: `club_id` (nullable), `department_id` (nullable), `created_by`
- Fields: `name`, `description`, `event_date`, `venue`, `organizer_name`, `registration_url`, `banner_url`, `capacity`, `tags` (text[]), `registered_count` (denormalized)

**event_registrations**
- PK: `(event_id, user_id)`; Fields: `status` (registered/interested/saved)

### Mentorship, Opportunities, Resources

**mentorship_requests**
- PK: `id`; FK: `mentor_id`, `mentee_id`; Fields: `area`, `message`, `status` (pending/active/completed/rejected), `conversation_id` (nullable FK, set on accept)
- Constraint: partial unique index preventing duplicate `pending` requests from the same mentee to the same mentor.

**opportunities**
- PK: `id`; FK: `posted_by`, `university_id` (nullable — can be cross-university public)
- Fields: `type` (internship/hackathon/research/scholarship/competition/ambassador/open_source/workshop/conference), `title`, `description`, `external_link`, `deadline`, `eligibility_tags` (text[])
- Indexes: `(deadline)`, `(type)`

**resources**
- PK: `id`; FK: `uploaded_by`, `university_id`, `department_id`, `semester` (int), `subject` (text or FK to a `subjects` lookup table)
- Fields: `title`, `file_url`, `resource_type` (notes/ppt/pdf/pyq/lab_manual/paper), `is_verified` (bool — true if faculty-uploaded), `search_vector`
- Indexes: `(university_id, department_id, semester, subject)`, GIN on `search_vector`

### Notifications, Reports, Moderation

**notifications**
- PK: `id`; FK: `recipient_id`, Fields: `type`, `payload` (jsonb), `is_read`, `created_at`
- Indexes: `(recipient_id, is_read, created_at)`

**notification_preferences**
- PK: `(user_id, category)`; Fields: `push_enabled`, `in_app_enabled`

**reports**
- PK: `id`; FK: `reporter_id`, `target_type` (post/comment/user), `target_id`; Fields: `reason`, `status` (open/reviewed/actioned), `created_at`

**moderation_actions**
- PK: `id`; FK: `admin_id`, `report_id` (nullable); Fields: `action` (dismiss/remove/warn/suspend/ban), `target_type`, `target_id`, `reason`, `created_at` — append-only, never updated/deleted.

**feature_flags**
- PK: `key` (text); Fields: `enabled` (bool), `description` — governs AI feature toggles (FR-AI-001).

### Row Level Security (RLS) strategy

- RLS is **enabled on every table containing user data.**
- General pattern: a Postgres function `current_user_university_id()` reads `auth.uid()` and returns the caller's `university_id`; most SELECT policies check `university_id = current_user_university_id()` (or `visibility = 'public_cross_university'` where applicable) alongside department/club scoping for narrower visibility.
- INSERT/UPDATE policies check `auth.uid() = author_id`/`owner_id` for self-authored rows.
- Admin tables (`moderation_actions`, verification queue) use a `has_role(auth.uid(), 'university_admin')` helper function checked in the policy, so elevated access is data-driven, not hardcoded.
- Messaging tables restrict SELECT to `auth.uid() IN (SELECT user_id FROM conversation_members WHERE conversation_id = messages.conversation_id)`.
- This keeps **all authorization logic in the database**, so a compromised or buggy client can never bypass it — critical since there is no custom backend server to add a second authorization layer.

---

## 40. API Requirements

UniConnect uses Supabase's auto-generated PostgREST API + RPC (Postgres functions) for most operations, and Edge Functions for anything requiring server-side secrets (AI, push dispatch) or multi-step transactional logic. Representative endpoints:

| Operation | Type | Auth | Input | Output | Validation / Error Cases |
|---|---|---|---|---|---|
| `signUp` | Supabase Auth | None (public) | university email, password | session, pending verification status | Reject non-email format; rate-limit signup attempts per IP |
| `verifyOtp` | Supabase Auth | None (has pending session) | email, OTP code | verified session | Expired/invalid OTP → 401 with retry count remaining |
| `createPost` | RPC (Postgres function) | Required | type, content, category[], media[], visibility | post row | Reject if no category selected (FR-POST-002); reject if department/club not owned by caller's university |
| `getFeed` | PostgREST SELECT via view | Required | filters, cursor | paginated posts | RLS enforces university/department/club scope automatically |
| `markAcceptedAnswer` | RPC | Required (must be post author) | postId, commentId | updated post | 403 if caller ≠ post author; 400 if comment not under that post |
| `requestToJoinProject` | RPC | Required | projectId, message | request row | 409 if `member_count = team_size` (auto-reject per FR-PROJECT-005); 409 if duplicate pending request exists |
| `respondToProjectRequest` | RPC (transactional) | Required (must be project owner) | requestId, decision | updated request + inserted project_members row on accept | Transaction ensures member insert and status update are atomic |
| `sendMessage` | RPC | Required | conversationId or recipientId, content | message row | If no existing conversation and not connected → creates `message_requests` row instead of direct message (FR-CHAT-001); rate-limited |
| `createMentorshipRequest` | RPC | Required | mentorId, area, message | request row | 409 if duplicate pending request exists (unique partial index) |
| `reportContent` | RPC | Required | targetType, targetId, reason | report row | Rate-limited to prevent report-spam abuse |
| `aiSummarizeThread` (Edge Function) | POST | Required, feature-flag checked | postId | summary text | Returns 503 with graceful client fallback if `feature_flags.ai_summarization.enabled = false` or Gemini quota exceeded |
| `aiDoubtAssistant` (Edge Function) | POST | Required, feature-flag checked | question text | AI draft answer (labeled) | Same graceful-degradation pattern as above |
| `dispatchPushNotification` (Edge Function, internal/cron) | Server-only | Service role | notification batch | push receipts | Retries via Expo push receipt API; logs failures |
| `adminReviewReport` | RPC | Required (admin role) | reportId, action, reason | moderation_actions row + side effect (content removal, user suspension) | 403 if caller lacks admin scope for that content's university/club |

**General API rules**
- All mutating RPCs run inside a Postgres transaction where more than one table is affected (e.g., accept join request → insert member + update request + decrement discovery visibility if now full).
- All endpoints return typed errors (`{ code, message }`) the client maps to user-facing copy — never raw Postgres errors surfaced to the UI.
- Every list endpoint is cursor-paginated; no unbounded `SELECT *`.

---

## 41. Realtime Architecture

Supabase Realtime (Postgres logical replication → WebSocket) is used **only** where live updates materially improve UX, to control connection/read cost:

| Feature | Realtime? | Mechanism |
|---|---|---|
| Chat messages | Yes | Subscribe to `messages` INSERT events filtered by `conversation_id` |
| Typing indicator | Yes (lightweight) | Supabase Presence channel per conversation, ephemeral, not persisted |
| Notification badge count | Yes | Subscribe to `notifications` INSERT events filtered by `recipient_id` |
| Feed | No | Pull-to-refresh + pagination only; avoids an expensive always-open subscription for a screen every user has open constantly |
| Project workspace task list | No (MVP) | Refresh on screen focus; V1 candidate for realtime if teams request it |
| Event registration count | No | Refreshed on view; denormalized counter updated via trigger, not pushed live |

Realtime channels are closed when a screen unmounts to control concurrent-connection cost (relevant to Supabase free-tier connection limits, see Section 52).

---

## 42. Storage Strategy

Supabase Storage buckets, each with explicit size/type policy enforced both client-side (pre-upload check) and via a Storage policy / Edge Function validation (server-side, since client checks alone are not trustworthy):

| Bucket | Purpose | Max size | Allowed types | Access |
|---|---|---|---|---|
| `avatars` | Profile photos | 2MB | jpg/png/webp | Public read, owner write |
| `post-media` | Feed images/videos/PDFs/PPTs | 25MB (images/docs), 50MB (video, 60s cap) | jpg/png/webp/pdf/pptx/mp4 | University-scoped read (signed URL), author write |
| `resources` | Vault notes/PPTs/PDFs/papers | 25MB | pdf/pptx/docx | University-scoped read, uploader write |
| `event-banners` | Event images | 5MB | jpg/png/webp | Public (within university) read, club-admin write |

**Cost-control measures (ties into Section 52):**
- Video capped at 60 seconds and 50MB client-side before upload begins (reject early, don't waste bandwidth).
- Images auto-compressed client-side (Expo ImageManipulator) to a max 1600px edge before upload.
- Signed URLs with short expiry for private buckets to avoid unbounded public egress.
- No auto-play video in feed (thumbnail + tap-to-play) to reduce unnecessary bandwidth consumption.

---

## 43. AI Architecture

**Principle (FR-AI-001):** every AI feature is optional, feature-flagged, and the core app must function fully with AI off. AI calls are never made directly from the client.

```
Client → Supabase Edge Function (ai-proxy) → Gemini API
                    │
                    ├─ checks feature_flags table before calling Gemini
                    ├─ checks per-user daily AI call quota (table: ai_usage_log)
                    └─ returns graceful fallback message if disabled/quota exceeded
```

**MVP AI features**
1. **Thread Summarization** — Edge Function receives `postId`, fetches comments server-side, sends a bounded prompt (comments truncated to a token budget) to Gemini, returns a 3–5 sentence summary. Cached per post (`post_summaries` table) and only regenerated if new comments exceed a threshold since last summary, to control API call volume.
2. **Doubt Assistant** — Edge Function receives question text, returns a draft explanation clearly labeled "AI-suggested — verify with your seniors/faculty," shown only if the asker opts in (button, not automatic), further limiting call volume.

**Quota/cost controls**
- Daily per-user AI call cap (e.g., 10 calls/day) enforced in `ai_usage_log`, configurable via `feature_flags`.
- Prompts are kept short and single-turn (no multi-turn AI chat in MVP) to stay within Gemini free-tier request/token limits.
- If Gemini free-tier quota is exhausted platform-wide, the Edge Function returns a graceful "AI temporarily unavailable" response rather than erroring the whole request.

**V1/Future AI**
- AI project matching (semantic embedding similarity re-rank on top of the MVP rule-based score).
- AI moderation classifier (toxicity/spam) — MVP ships a zero-cost regex/keyword pre-filter (FR-MOD-005) as the functional equivalent; this is upgraded to a small AI classifier in V1 once cost is justified by scale.

---

## 44. Notification Architecture

```
DB event (trigger) → notifications table INSERT
                         │
                         ├─ Realtime → in-app badge update (instant)
                         └─ Edge Function (cron, batched every 1–2 min)
                                  → checks notification_preferences
                                  → batches low-priority types (likes)
                                  → sends via Expo Push API → device
```

- In-app notifications are always written immediately (single source of truth).
- Push dispatch is batched on a short interval (not per-event) to reduce Edge Function invocation count and stay within free-tier limits, except high-priority types (message requests, mentorship requests, accepted answers) which dispatch immediately.
- Expo Notifications is used for the client SDK; Expo's push service forwards to FCM (Android) and APNs (iOS) — no direct FCM/APNs integration code needed, simplifying cross-platform delivery.

---

## 45. Security & Privacy

- **Authentication:** Supabase Auth (email + OTP), JWT-based sessions, short-lived access tokens with refresh rotation.
- **Authorization:** Enforced primarily via Postgres RLS (Section 39) — the client is never trusted as an authorization boundary.
- **Secrets management:** Gemini API key and any service-role keys live only in Supabase Edge Function environment variables; never bundled into the mobile app or exposed via any client-readable table.
- **File upload security:** Type/size validated both client-side (UX) and server-side (Edge Function/Storage policy, authoritative); uploaded documents are not executed/rendered as HTML to prevent stored-content XSS via file preview.
- **University verification:** OTP hashed at rest, single-use, rate-limited (Section 32).
- **Rate limiting:** Applied at the RPC level via a shared `rate_limit_check(user_id, action, window)` Postgres function backed by a lightweight `rate_limits` counter table, covering posts, comments, messages, reports, and AI calls.
- **Message privacy:** RLS restricts message read/write to conversation members only; blocked users cannot open new conversations with the blocker (checked in `sendMessage` RPC).
- **Personal information protection:** Users control visibility of contact links (GitHub/LinkedIn/portfolio) per Decision in Section 20; email addresses are never exposed to other users, only used internally for auth/notifications.
- **Report handling:** Reports and moderation actions are logged immutably (append-only `moderation_actions`) for accountability.
- **Admin access:** Role-checked via a `has_role()` Postgres function referenced in RLS policies, not client-side flags — a malicious client cannot self-grant admin.
- **API key protection:** No third-party API key (Gemini, Expo push token servers) is ever present in the mobile bundle.
- **AI API security:** All AI calls proxied through Edge Functions with per-user quota checks (Section 43), preventing quota-drain abuse and key leakage.
- **Content moderation:** Layered — banned-word pre-filter (automatic) → user reports (community-driven) → admin review (human-in-the-loop) → immutable action log.

---

## 46. Scalability

- Stateless Edge Functions scale horizontally by default (Supabase-managed).
- Postgres is the single scaling constraint to watch; MVP scale (one to a few universities, thousands of users) is comfortably within Supabase's managed Postgres capability without read replicas.
- Denormalized counters (`member_count`, `registered_count`, `upvote_count`, `contribution_score`) avoid expensive COUNT() aggregation queries at read time, updated via triggers on write — a standard read-heavy-social-app pattern.
- Cursor-based pagination throughout avoids the classic OFFSET-scaling problem on large tables (`posts`, `messages`, `notifications`).
- Architecture is explicitly multi-tenant-ready (every content table carries `university_id`) so horizontal growth to more universities does not require a schema rework — only Section 37's future cross-university features require new work.

## 47. Performance Requirements

- NFR-PERF-001: Feed initial paint < 2s on 4G (Section 17).
- NFR-PERF-002: Chat message delivery < 1s under normal load (Section 19).
- NFR-PERF-003: Search results returned < 1.5s for typical queries via indexed full-text search (Section 30).
- NFR-PERF-004: App cold start < 3s on a mid-range Android device (React Native/Expo target).
- NFR-PERF-005: Image uploads compressed client-side before network transfer to reduce perceived upload time on campus Wi-Fi/mobile data.

## 48. Analytics & Metrics

MVP analytics are intentionally minimal (no dedicated analytics pipeline/warehouse):
- Track via lightweight Postgres event logging (`app_events` table, optional) or Supabase's built-in dashboard: DAU/WAU proxy via `last_active_at` on `users`, post/comment volume, question-answer-rate, project-request-acceptance-rate, event-registration counts.
- No third-party analytics SDK required for MVP (avoids privacy complexity and cost); can be added in V1 (e.g., PostHog free tier) if deeper funnel analysis is needed.

## 49. Error Handling

- All RPC/Edge Function responses use a consistent error envelope `{ error: { code, message, details? } }`; the client maps known codes to friendly copy and falls back to a generic "Something went wrong, please try again" for unknown codes.
- Network failures during post/message creation queue the action locally (optimistic UI + retry) rather than silently failing, per Section 17's edge cases.
- AI feature failures degrade gracefully (Section 43) — never block the underlying core action (e.g., posting a question still succeeds even if the doubt-assistant call fails).
- Upload failures (size/type rejection) surface inline, before the record is created, never as a post-submit error.

## 50. Testing Strategy

- **Unit tests:** Postgres functions/triggers (business logic — e.g., team-full auto-reject, accepted-answer toggle) tested via `pgTAP` or equivalent SQL test harness; client-side utility functions (contribution score formula, matching score formula) tested with Jest.
- **RLS policy tests:** Dedicated test suite asserting cross-university/cross-department data is NOT retrievable by unauthorized users — critical given RLS is the sole authorization layer (Section 45).
- **Integration tests:** Key flows (signup→verify→post→comment→accept-answer; create-project→request→accept→workspace-access) tested end-to-end against a Supabase local dev instance.
- **Manual/UAT testing:** Structured test scripts covering the Core User Journeys (Section 10) executed by the team before each milestone demo.
- **Load/perf smoke test:** Basic scripted load test (e.g., k6 or Artillery) against the feed and messaging endpoints to sanity-check Section 47 targets before final demo — not a full load-testing program.

## 51. Deployment Strategy

- **Backend:** Supabase project (single environment for MVP: one "production" project; optionally a second free-tier project for staging if time allows).
- **Database migrations:** Managed via Supabase CLI migration files, version-controlled in Git — never manual schema edits via dashboard for tracked changes.
- **Mobile app distribution:** Expo Application Services (EAS) Build for Android APK/AAB and iOS builds; for demo purposes, Expo Go or an internal EAS build distributed via link/QR code satisfies the academic demonstration requirement without needing paid App Store/Play Store listings.
- **CI:** GitHub Actions running lint + unit tests on every push; optional EAS Build trigger on merge to main.
- **Environment config:** Supabase URL/anon key in app config (safe to expose — protected by RLS); service-role keys and Gemini key only in Edge Function secrets, never committed to Git.

## 52. Cost Optimization (₹0 Upfront Target)

| Layer | Free-tier basis | What's free | What has limits | What may eventually cost |
|---|---|---|---|---|
| Supabase (DB, Auth, Storage, Realtime, Edge Functions) | Free tier | Up to 500MB DB, 1GB storage, 50k monthly active users on Auth, 2M Edge Function invocations | Storage/DB size caps, concurrent Realtime connections, Edge Function execution time | Paid Pro tier (~$25/mo) only needed if storage/DB exceeds free cap — realistic risk area is media storage growth |
| Gemini API | Free tier | Generous free requests/day for a low-traffic student app | Requests-per-minute and per-day caps | Paid tier only if AI usage scales far beyond a class demo/small user base |
| Expo / EAS Build | Free tier | Unlimited Expo Go development, limited free EAS builds/month | Build queue limits on free tier | EAS paid plan only needed for frequent production builds at scale |
| Expo Push / FCM | Free | Push notification delivery is free at any realistic MVP scale | None significant | N/A |
| Hosting (no custom server) | N/A — architecture avoids this cost entirely | Everything (no server to host) | — | — |
| GitHub | Free | Unlimited public/private repos, Actions minutes (free tier) for a small project | Actions minutes cap on free tier | Unlikely to matter at this scale |
| App Store / Play Store listing | N/A for academic demo | Expo Go / EAS internal distribution needs no store listing | — | Official public store listing has one-time (Play, ~$25) / annual (Apple, ~$99) fees — explicitly NOT required for the academic deliverable |

**Concrete cost-control practices**
- **Video uploads:** hard-capped at 60s/50MB client-side (Section 42) — the single biggest storage/bandwidth risk if left uncontrolled.
- **Database size:** denormalized counters and cursor pagination reduce query cost; periodic cleanup/archival job for old notifications (>90 days) keeps the `notifications` table lean.
- **AI usage:** per-user daily quota + caching of summaries (Section 43) keeps Gemini calls minimal and predictable.
- **Bandwidth:** client-side image compression, no video autoplay, signed URLs with short expiry to avoid unbounded hotlinking/egress.
- **Realtime connections:** channels closed on screen unmount (Section 41) to stay under free-tier concurrent connection limits.
- **What to avoid entirely:** any managed Kubernetes/container hosting, third-party analytics SDKs with paid tiers, third-party push services beyond Expo/FCM, and any service billed per-seat rather than per-usage.

---

## 53–54. Development Roadmap & Sprint Breakdown

Assumes a small team (3–5 students) over a ~14–16 week semester, working in ~2-week sprints. Phases are dependency-ordered.

**Phase 1 (Weeks 1–2) — Foundation**
- Deliverables: Repo setup, Expo app skeleton, Supabase project, CI pipeline, core schema migration (users, universities, departments), Auth with university-email OTP.
- Dependencies: None.
- Testing: RLS smoke test on `users`/`universities`; signup/verify flow manual test.
- Outcome: A user can sign up, verify, and land on an empty home screen.

**Phase 2 (Weeks 3–4) — Profiles & University Structure**
- Deliverables: Profile creation/edit UI, skills tagging, department selection, `user_skills` schema, basic Explore → Departments screen.
- Dependencies: Phase 1 auth.
- Testing: Profile CRUD tests, RLS cross-university isolation test.
- Outcome: Full profile visible and editable; department structure browsable.

**Phase 3 (Weeks 4–6) — Social Feed**
- Deliverables: Post creation (all types except polls if time-constrained), feed queries with pagination, categories, reactions, bookmarks.
- Dependencies: Phase 2 (author identity/department scoping).
- Testing: Post CRUD, RLS visibility tests, feed pagination correctness.
- Outcome: Working core feed — demoable milestone 1.

**Phase 4 (Weeks 6–7) — Comments & Q&A**
- Deliverables: Threaded comments, accepted-answer mechanism, upvotes, "Ask a Senior" boost logic.
- Dependencies: Phase 3.
- Testing: Accepted-answer RPC tests, upvote-count trigger tests.
- Outcome: Full Q&A loop functional.

**Phase 5 (Weeks 7–9) — Messaging**
- Deliverables: Conversations, message requests, accept/reject/block, Realtime chat, labels.
- Dependencies: Phase 2 (profiles to message).
- Testing: RLS message-privacy tests, Realtime delivery smoke test.
- Outcome: Working professional chat — demoable milestone 2.

**Phase 6 (Weeks 9–11) — Projects & Team Formation**
- Deliverables: Build With Me listings, project requests, workspace (tasks/members/links), Hackathon Teams (reuse schema), Find Teammates rule-based scoring.
- Dependencies: Phases 2–3 (profile skills, post-like discovery UI patterns).
- Testing: Transactional accept-request test, team-full auto-reject test, matching-score unit test.
- Outcome: End-to-end project collaboration loop — key differentiator demo.

**Phase 7 (Weeks 11–12) — Clubs & Events**
- Deliverables: Club creation/approval flow, club pages, roles, event creation, registration, opportunity board.
- Dependencies: Phase 1 (admin roles), Phase 3 (posting patterns reused for club posts).
- Testing: Club approval-gate test, event-capacity block test.
- Outcome: Full campus community layer functional.

**Phase 8 (Weeks 12–13) — Mentorship, Resource Vault, Notifications**
- Deliverables: Mentorship request/accept flow, Resource Vault taxonomy + upload + search, full notification system with preferences and batching.
- Dependencies: Phases 5 (mentorship reuses messaging), 3 (resource upload reuses post-media patterns).
- Testing: Duplicate-mentorship-request block test, notification preference filter test.
- Outcome: All MVP feature surfaces complete.

**Phase 9 (Week 13–14) — AI Features & Moderation**
- Deliverables: AI thread summarization, AI doubt assistant (Edge Functions + feature flags), banned-word pre-filter, report/moderation queues, admin panel.
- Dependencies: Phase 3 (content to summarize/moderate).
- Testing: Feature-flag-off regression test (core app works with AI disabled), moderation-queue role-scoping test.
- Outcome: Safety and differentiation layer complete.

**Phase 10 (Weeks 15–16) — Testing, Polish, Deployment**
- Deliverables: Full regression pass, performance smoke test, EAS builds for demo devices, documentation, viva prep materials (architecture diagrams, schema ERD, demo script).
- Dependencies: All prior phases.
- Testing: Full UAT against Core User Journeys (Section 10); load smoke test against Section 47 targets.
- Outcome: Deployable, demoable, defensible final product.

---

## 55. Risks & Mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Scope creep toward the "Future" feature list | High — semester deadline miss | Strict adherence to Section 35 MVP list; any new feature request evaluated against the exclusion rule in Decision 9 (Section 12A) |
| Supabase free-tier limits hit mid-semester (storage/DB size) | Medium | Cost-control practices in Section 52; monitor usage weekly; video/image caps enforced from day 1, not retrofitted |
| RLS misconfiguration exposing cross-university data | High — trust/safety failure | Dedicated RLS test suite (Section 50) run in CI on every schema change |
| Gemini free-tier quota exhaustion during demo | Medium | Per-user AI quota + caching (Section 43); AI features are feature-flagged off gracefully, core app unaffected |
| Small team, limited iOS testing devices | Medium | Rely on Expo Go / EAS internal builds and iOS Simulator; prioritize Android as primary demo device if hardware-constrained |
| Low initial content (empty feed at demo time) | Medium — weak demo impression | Seed script with realistic sample data (users, posts, projects, events) for demo/viva purposes, clearly marked as seed data |
| Moderation queue never tested with real abuse patterns | Low-Medium | Manually inject test reports/banned-word cases in UAT to validate the pipeline end-to-end |
| Team underestimates messaging/Realtime complexity | Medium | Scheduled as its own phase (Phase 5) with dedicated time rather than bundled into feed work |

## 56. Future Expansion

Covered in Section 37 (Future Roadmap): cross-university networking, monetization tiers, video/voice, trained ML ranking/matching, admin web dashboard, alumni network, public API/LMS integration.

## 57. Success Metrics

**Academic project success metrics**
- All MVP functional requirements (FR-*) demonstrably working in the final demo.
- RLS test suite passing with 100% of cross-tenant isolation cases covered.
- Core User Journeys (Section 10) completable end-to-end without manual database intervention.
- Positive viva evaluation on the technical-depth criteria listed in Section "Academic Project Requirements" below.

**Product success metrics (if continued beyond the course)**
- Activation: % of verified signups who complete profile + make first post/comment within 7 days.
- Engagement: WAU/MAU ratio, average accepted-answer rate on questions (quality of Q&A loop).
- Collaboration: % of "Build With Me" listings that reach a filled team; average time-to-first-join-request.
- Retention: Day-7 and Day-30 retention of verified students.
- Trust: reports-actioned ratio, average moderation response time.

---

## Academic Project Requirements (Viva Readiness)

- **Novelty:** Combination of verified academic identity + structured Q&A + project/hackathon team formation in a single university-scoped network — not a clone of any single existing product.
- **Technical complexity:** Multi-tenant relational schema with RLS-based authorization (no application-layer auth bypass possible), transactional accept/reject workflows, denormalized-counter consistency via triggers, cursor-based pagination at scale.
- **Research component:** Rule-based recommendation/matching formula (Section 23) with documented scoring rationale — a legitimate small "algorithms" component defensible in viva without overclaiming ML sophistication.
- **Algorithms discussable in viva:** Skill-overlap ranking algorithm (Find Teammates), Contribution Score formula, feed ranking (recency-decay engagement score), rate-limiting sliding-window counter logic.
- **Database concepts:** Full 3NF-normalized relational design, composite/partial unique indexes (e.g., mentorship duplicate-prevention), GIN indexes for full-text search and array columns, RLS policy design.
- **Networking/realtime concepts:** WebSocket-based Realtime subscriptions (Postgres logical replication), Presence channels for typing indicators, push notification delivery pipeline (Expo → FCM/APNs).
- **Security concepts:** Row Level Security as the sole authorization boundary, OTP-based verification, rate limiting, secret isolation (Edge Functions vs client), immutable audit logging.
- **AI components:** Server-proxied LLM calls with quota management and graceful degradation — a defensible, honestly-scoped AI integration rather than an inflated "AI-powered platform" claim.
- **Scalability concepts:** Multi-tenant schema design ready for horizontal growth, denormalization tradeoffs, cursor pagination vs offset pagination.
- **Software engineering concepts:** Feature-flag-driven architecture, RLS-first authorization pattern, CI-driven migration/testing discipline, phased/sprint-based delivery with dependency ordering.

---

# FINAL DELIVERABLES

## 1. Feature Priority Matrix

| Feature | MVP | V1 | Future | Complexity | Impact |
|---|---|---|---|---|---|
| Social feed (all post types) | ✅ | | | Medium | High |
| Q&A + accepted answers | ✅ | | | Medium | High |
| University/Dept/Club structure | ✅ | | | Low | High |
| Multi-university networking | Architected | Partial (read-only) | Full | High | Medium |
| Messaging + requests | ✅ | | | Medium | High |
| Group messaging | | ✅ | | Medium | Low |
| Profile + Contribution Score | ✅ | | | Low | High |
| Advanced badges/leaderboard | | ✅ | | Medium | Low |
| Build With Me + workspace | ✅ | | | Medium-High | High |
| Kanban/Gantt project tools | | | ✅ | High | Low |
| Hackathon teams | ✅ | | | Low | High |
| Find Teammates (rule-based) | ✅ | | | Medium | High |
| AI project matching (semantic) | | ✅ | | High | Medium |
| Faculty publishing tools | ✅ | | | Low | High |
| Mentorship (lightweight) | ✅ | | | Low | Medium |
| Clubs & approval flow | ✅ | | | Medium | High |
| Events + registration | ✅ | | | Low | High |
| Event waitlists | | ✅ | | Low | Low |
| Opportunity Board | ✅ | | | Low | Medium |
| Resource Vault | ✅ | | | Medium | High |
| Resource versioning/dedup (AI) | | ✅ | | Medium | Low |
| Notifications (core) | ✅ | | | Medium | High |
| Notification digest emails | | ✅ | | Low | Low |
| Search (Postgres FTS) | ✅ | | | Low | Medium |
| AI summarization | ✅ | | | Medium | Medium |
| AI doubt assistant | ✅ | | | Medium | Medium |
| AI moderation classifier | | ✅ | | Medium | Medium |
| Email-domain verification | ✅ | | | Low | High |
| ID-upload verification | | ✅ | | Medium | Medium |
| Moderation & reporting | ✅ | | | Medium | High |
| Admin panel (in-app, basic) | ✅ | | | Low | High |
| Admin web dashboard | | ✅ | | Medium | Medium |
| Monetization tiers | | | ✅ | Medium | Medium |
| Video/voice calling | | | ✅ | High | Medium |
| Alumni network | | | ✅ | Medium | Medium |

## 2. User Role Permission Matrix

| Capability | Student | Senior* | Faculty | Club Admin | University Admin | Platform Admin |
|---|---|---|---|---|---|---|
| Create posts/comments | ✅ | ✅ | ✅ | ✅ (as club) | ✅ | ✅ |
| Mark accepted answer (own question) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Upload resources | Community-flag | Community-flag | Verified | — | — | — |
| Create projects/hackathon teams | ✅ | ✅ | ✅ | — | — | — |
| Offer mentorship | — | ✅ | ✅ | — | — | — |
| Request mentorship | ✅ | ✅ | — | — | — | — |
| Create club (request) | ✅ | ✅ | ✅ | — | — | — |
| Approve club creation | — | — | — | — | ✅ | ✅ |
| Post as club / manage club members | — | — | — | ✅ | — | — |
| Create events (own club/dept) | — | — | ✅ (dept) | ✅ (club) | ✅ | ✅ |
| Post university-wide announcement | — | — | — | — | ✅ | ✅ |
| Post research opportunity | — | — | ✅ | — | ✅ | ✅ |
| Report content/users | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Review reports (club-scoped) | — | — | — | ✅ | ✅ | ✅ |
| Review reports (university-scoped) | — | — | — | — | ✅ | ✅ |
| Warn / suspend user | — | — | — | — | ✅ | ✅ |
| Permanently ban user | — | — | — | — | — | ✅ |
| Manual verification review | — | — | — | — | ✅ | ✅ |
| Cross-university admin scope | — | — | — | — | — | ✅ |

*"Senior" is not a separate role — it is any student with `year ∈ {3,4}` or postgraduate status; permissions are identical to Student except where content is boosted (e.g., "Ask a Senior" visibility) or mentorship-offering is unlocked.

## 3. Core User Flows

- **Registration:** Open app → Sign up → Enter university email → Receive OTP → Enter OTP → Domain matched to university → Verified Student/Faculty status granted → Prompted to complete profile (department, year, skills) → Land on feed.
- **University verification (non-matching email):** Sign up with non-domain email → Routed to manual queue → Upload student ID photo → University Admin reviews in Admin Panel → Approve/Reject → User notified of outcome.
- **Creating a post:** Tap Create → Select type → Enter content/media → Select category(ies) → Select visibility → Publish → Appears in relevant feeds.
- **Asking a doubt:** Create → Question type → Optionally toggle "Ask a Senior" → Select category → Publish → Notified as answers arrive → Review answers → Mark Accepted Answer.
- **Answering a doubt:** Browse feed/category → Open question → Write answer as comment → Submit → Notified if marked Accepted.
- **Messaging:** Visit profile → Tap Message → If unconnected, message enters recipient's Message Requests → Recipient Accepts/Rejects/Blocks → If accepted, conversation moves to Inbox, further messages flow directly.
- **Creating a project:** Projects tab → Create Project → Fill title/description/tech stack/skills needed/team size → Publish → Appears in Build With Me discovery.
- **Joining a project:** Browse/filter Build With Me → Open listing → Request to Join with message → Owner reviews in request queue → Accept → Applicant added to `project_members`, workspace unlocked.
- **Creating a hackathon team:** Projects tab → Create → Toggle Hackathon → Fill hackathon name/deadline/skills/idea → Publish → Auto-archives after deadline.
- **Creating a club event:** Club page (as Club Admin) → Create Event → Fill details/registration link/capacity → Publish → Followers notified → Users register/save/mark interested.
- **Faculty publishing resources:** Faculty account → Create Post/Resource → Upload file → Tag Department/Semester/Subject → Publish → Appears in feed and Resource Vault as Verified.
- **Mentorship request:** Browse mentors filtered by area → View mentor profile → Send Mentorship Request with message → Mentor Accepts → Labeled conversation created automatically.
- **Reporting content:** Tap ⋯ on post/comment/profile → Report → Select reason → Submit → Enters relevant scoped moderation queue → Admin reviews → Action taken → (Optionally) Reporter notified of resolution.

## 4. Database ERD Description

Core relationship summary (for diagramming):

- `universities` 1─* `departments`; `universities` 1─* `users`; `departments` 1─* `users`.
- `users` 1─* `posts` (author); `posts` *─* `post_categories` (via junction on category enum); `posts` 1─* `post_media`; `posts` 1─* `comments`; `comments` 1─* `comments` (self-referencing replies); `posts`/`comments` *─* `users` via `reactions` (polymorphic target_type/target_id); `users` *─* `posts` via `bookmarks`.
- `users` *─* `users`/`clubs`/`categories` via `user_follows` (polymorphic followed_type/followed_id).
- `users` *─* `skills` via `user_skills`.
- `users` 1─* `projects` (owner); `projects` *─* `users` via `project_members`; `projects` 1─* `project_requests` (applicant = users); `projects` 1─* `project_tasks`; `projects` *─* `skills` via `project_skills_required`.
- `users` *─* `users` via `conversations`/`conversation_members`; `conversations` 1─* `messages`; `conversations` 1─* `message_requests` (when `is_request = true`); `users` *─* `users` via `blocked_users`.
- `universities` 1─* `clubs`; `clubs` *─* `users` via `club_members`; `clubs` 1─* `events`; `departments` 1─* `events` (optional alt organizer); `events` *─* `users` via `event_registrations`.
- `users` *─* `users` via `mentorship_requests` (mentor/mentee), optionally linked 1─1 to a `conversations` row on accept.
- `universities` 1─* `opportunities`; `universities`+`departments` 1─* `resources` (with semester/subject taxonomy).
- `users` 1─* `notifications`; `users` 1─* `notification_preferences` (per category).
- `users` 1─* `reports` (reporter); `reports` 1─* `moderation_actions`; `users` 1─* `moderation_actions` (admin actor) — polymorphic target_type/target_id on both `reports` and `moderation_actions` pointing at posts/comments/users.

## 5. Recommended Mobile Screen List (MVP)

**Auth/Onboarding:** Splash, Sign Up, OTP Verification, Manual Verification Upload, Profile Setup (department/year/skills), Onboarding Feed Preferences.

**Core Navigation (bottom tabs):** Home (Feed), Explore, Projects, Messages, Notifications, Profile.

**Home/Feed:** Feed (category filter chips), Post Detail (comments/answers), Create Post (composer with type selector), Search Results (global, tabbed).

**Explore:** Explore Home, Department Detail, Club List, Club Detail, Club Create Request, Opportunity Board, Opportunity Detail, Resource Vault (taxonomy browser), Resource Detail/Viewer.

**Projects:** Build With Me Discovery, Project Detail, Create Project/Hackathon Team, Project Workspace (tasks/members/links), Project Requests Queue (owner view), Find Teammates.

**Messages:** Inbox (label filters), Message Requests, Chat Screen, Conversation Search.

**Events:** Event Detail, Event Create (club admin), My Events (registered/saved).

**Mentorship:** Mentor Discovery, Mentor Profile, My Mentorships (as mentor/mentee), Mentorship Request Modal.

**Notifications:** Notification List, Notification Preferences (Settings sub-screen).

**Profile:** My Profile, Edit Profile, Public Profile (other users), Bookmarks, Settings (privacy, notifications, account), Admin Panel (role-gated: Verification Queue, Club Approval Queue, Moderation Queue, Announcement Composer).

**Shared/System:** Empty States (per screen), Loading Skeletons, Error/Retry States, Report Modal, Block/Mute confirmation sheets.

## 6. Development Backlog (MVP, Implementation-Ready)

**Epic: Authentication & Verification**
- User Story: As a new user, I can sign up with my university email and verify via OTP so my account is trusted.
  - AC: Given a valid university-domain email, OTP is sent within 10s; given correct OTP within 10 minutes, account becomes `verified_student`/`verified_faculty` immediately.
  - Priority: P0
- User Story: As a user with a non-matching email, I can submit ID proof for manual verification.
  - AC: Given an uploaded ID image, a record appears in the University Admin's verification queue within one refresh.
  - Priority: P0

**Epic: Social Feed**
- User Story: As a student, I can create a categorized post of any supported type.
  - AC: Submitting without a category is blocked with an inline error (FR-POST-002).
  - Priority: P0
- User Story: As a student, I can mark an accepted answer on my own question.
  - AC: Only the post author sees the "Accept" control; accepting notifies the answerer.
  - Priority: P0

**Epic: Messaging**
- User Story: As a user, my first message to a stranger goes to their Message Requests, not their Inbox.
  - AC: Recipient sees it under Message Requests tab with Accept/Reject/Block controls.
  - Priority: P0

**Epic: Project Collaboration**
- User Story: As a project owner, I can review and accept/reject join requests, and accepted applicants gain workspace access.
  - AC: Accepting inserts a `project_members` row and the applicant can immediately open the workspace.
  - Priority: P0
- User Story: As a project owner, requests are auto-rejected once my team is full.
  - AC: At `member_count = team_size`, new requests receive an automatic "team full" rejection.
  - Priority: P0

**Epic: Clubs & Events**
- User Story: As a student, I can request to create a club, pending University Admin approval.
  - AC: Club is invisible in Explore until `status = approved`.
  - Priority: P0
- User Story: As a Club Admin, I can create an event with a capacity cap.
  - AC: Registrations beyond capacity are blocked with a clear message.
  - Priority: P1

**Epic: Mentorship**
- User Story: As a junior, I can request mentorship from an available senior in a specific area.
  - AC: Duplicate pending requests to the same mentor are blocked.
  - Priority: P1

**Epic: Resource Vault**
- User Story: As faculty, I can upload a resource tagged by department/semester/subject, marked Verified.
  - AC: Resource is discoverable via both taxonomy navigation and search immediately after upload.
  - Priority: P1

**Epic: Notifications**
- User Story: As a user, I can configure push vs in-app preferences per notification category.
  - AC: Disabling push for "Likes" stops push delivery for likes while other categories are unaffected.
  - Priority: P1

**Epic: AI Features**
- User Story: As a user, I can request an AI summary of a long comment thread.
  - AC: Available only when `feature_flags.ai_summarization.enabled = true`; app functions normally if disabled.
  - Priority: P2

**Epic: Moderation**
- User Story: As any user, I can report a post/comment/user with a reason.
  - AC: Report appears in the correctly-scoped admin queue (club/university) within one refresh.
  - Priority: P0

*(Priority key: P0 = blocking MVP demo, P1 = required for full MVP scope, P2 = valuable but first to cut if time-constrained.)*

## 7. Final MVP Definition

**Build exactly this for Semester 7:** A React Native (Expo) + Supabase mobile app where a verified student or faculty member (via university-email OTP) can: post and browse a categorized academic feed with a working accepted-answer Q&A mechanism; message other verified users through a request-gated professional inbox; build a profile with skills and a transparent Contribution Score; publish and join student-led projects and hackathon teams through an accept/reject workflow with a lightweight shared workspace; discover teammates via rule-based skill matching; participate in university clubs (creation gated by admin approval) and their events; browse a structured, searchable academic Resource Vault and Opportunity Board; opt into lightweight senior/faculty mentorship; receive preference-controlled notifications; and report/be protected by a role-scoped moderation system — all governed end-to-end by Postgres Row Level Security, with two optional, feature-flagged AI conveniences (thread summarization, doubt assistant) that the app functions identically without.

**Explicitly do NOT build for Semester 7:** multi-university cross-networking beyond schema readiness, any monetization/payment flow, video/voice calling, group messaging, a trained ML recommendation or moderation model, Kanban/Gantt project management, event waitlists, a separate admin web dashboard, or native (non-Expo) mobile codebases. These are documented in Sections 36–37 as the deliberate, scoped path forward after the academic deliverable ships.
