# Product Requirements Document (PRD)
## Know Your City — Johannesburg Pilot
**Version:** 1.0  
**Status:** Revised implementation baseline — eight-metro strategy  
**Date:** 14 December 2026

## 1. Product summary

Know Your City is a mobile-first, multilingual civic education web application. It helps residents, businesses, visitors and community organisations understand municipal rules and locate official municipal information. The national product directory covers all eight South African metropolitan municipalities from day one. Johannesburg is the first operational pilot; the other seven metros are listed as onboarding/coming soon until their legal sources are verified and approved.

The product translates complex legal material into accessible explanations while preserving links to the authoritative legal text. It is not a legal practice, legal advice service, municipal enforcement system or official City of Johannesburg product.

## 2. Product principles

1. Evidence before explanation: answers must be grounded in approved source material.
2. Show the law: users can open the source document and cited clause.
3. Preserve legal status: distinguish enacted, draft, amended, repealed, superseded and unverified material.
4. Explain, do not overstate: identify uncertainty, exceptions and the need for professional advice.
5. Language access: support English, isiZulu, Sesotho, Setswana and Afrikaans in the pilot; design for additional languages.
6. Privacy by default: anonymous browsing; collect the minimum personal data necessary.
7. Municipal neutrality: explain the source and status without advocating for or against a municipality.

## 3. Goals

- Make verified Johannesburg municipal legislation discoverable.
- Explain selected bylaw provisions in plain language.
- Answer common questions with clause-level citations.
- Provide official service and public-participation links.
- Give authorised editors a controlled document ingestion and review workflow.
- Establish a reusable municipal data model for all eight metropolitan municipalities.

## 4. Non-goals for MVP

- Filing complaints directly with municipal systems.
- Paying fines, applying for permits or submitting legal forms.
- Giving personalised legal advice or predicting court outcomes.
- Automatically declaring a bylaw current based only on a website listing.
- Publishing machine translations as legally authoritative.
- Covering every municipal policy, tariff, provincial law and national statute.
- User accounts, saved history and personal profiles unless a later validated need exists.

## 5. Primary users

### Residents
Need quick, understandable answers about noise, waste, animals, roads, parking, property and public spaces.

### Businesses and traders
Need to understand trading rules, licensing dependencies, land-use requirements and official application channels.

### Visitors
Need accessible explanations of practical local rules.

### Community organisations
Need reliable source documents and shareable explanations for civic education.

### Content administrators and reviewers
Need to ingest, verify, version, translate, approve and withdraw content with an audit trail.

## 6. MVP capabilities

### 6.1 Home and discovery
- Identify the selected municipality prominently.
- Search bar with suggested topics.
- Category navigation.
- Recently reviewed and featured legal documents.
- Language selector available on every page.
- Clear links to official municipal channels.

### 6.2 Bylaw library
- Browse by category and topic.
- Search by title, keywords and clause text.
- Bylaw detail page with title, municipality, legal status, publication/commencement details when verified, source link, version history and contents.
- Show draft material separately from enacted bylaws.
- Do not imply that a listing on a municipal webpage proves all amendments or commencement details.

### 6.3 Civic assistant
- Accept natural-language questions.
- Ask one clarification when municipality, location or facts materially affect the answer.
- Retrieve only approved, in-force or appropriately labelled source records.
- Return a plain-language explanation, relevant caveats, cited clauses and source links.
- Show “insufficient verified information” when retrieval is weak or sources conflict.
- Answer in the selected language where a reviewed translation exists; otherwise disclose that the explanation is machine-generated and offer the source language.
- Never invent a clause number, penalty, deadline, authority, permit requirement or contact detail.

### 6.4 Rights and responsibilities guides
- Curated explainers linked to source clauses.
- Clearly distinguish statutory text, plain-language summary and editorial guidance.
- Show review date and reviewer status.

### 6.5 Municipal services directory
- Store official service links, phone numbers and contact channels only after verification.
- Label third-party or community resources distinctly.
- Do not imply the app can lodge a report unless an actual integration exists.

### 6.6 Notices and public participation
- Display official draft notices, comment deadlines and links.
- Keep draft proposals distinct from enacted legislation.
- Store source and capture date; show deadline only when explicitly verified.

### 6.7 Administration
- Role-based access.
- Document upload and metadata entry.
- Source provenance and verification checklist.
- Version linking and status changes.
- Clause extraction review.
- Translation review and publication approval.
- Audit log for all material changes.

## 7. Initial categories

- Waste and illegal dumping
- Noise and environmental health
- Roads, traffic, parking and public transport
- Animals and pet ownership
- Street and informal trading
- Property, buildings and land use
- Public health and nuisances
- Parks, public open spaces and cemeteries
- Water, electricity and municipal services
- Advertising and signage

Categories are navigation labels, not assertions that each topic is governed by a single bylaw.

## 8. Language requirements

Pilot interface languages:
- English (`en`)
- isiZulu (`zu`)
- Sesotho (`st`)
- Setswana (`tn`)
- Afrikaans (`af`)

Language choice must be stored as a user preference only if the user consents or uses a persistent setting. Legal source text remains intact. Translations are explanatory derivatives and must include translation status, reviewer, date and source version. A machine translation must never be labelled an official translation without documentary evidence.

Architecture should allow further South African languages and accessibility formats. The language policy source must be reviewed before making claims about the City's current statutory language obligations.

## 9. Legal content lifecycle

`discovered → ingested → metadata_review → legal_verification → clause_review → translation_review → approved → published`

Possible exception states: `rejected`, `superseded`, `repealed`, `withdrawn`, `needs_recheck`.

A document may be searchable internally while under review, but must not ground public legal answers until approved. Draft documents must be visibly labelled and excluded from answers about current law unless the user specifically asks about proposals.

## 10. Quality and acceptance criteria

- Every legal assistant answer has at least one valid source citation, or explicitly says no verified source was found.
- Every citation resolves to a stored source document and clause/section where available.
- The app distinguishes draft, enacted, repealed and unknown legal status.
- No secrets are present in client bundles or Git history.
- All admin mutations are authenticated, authorised and audited.
- Public pages are responsive and keyboard accessible.
- Language selector is present and functional.
- Search returns only documents allowed by publication status and access policy.
- Test suite includes adversarial prompts requesting invented fines, clauses or legal certainty.
- Seed data contains no fabricated legal text.

## 11. MVP release gates

1. At least 10 high-priority Johannesburg source documents ingested and legally verified before public AI launch.
2. Every public document page displays provenance and status.
3. At least 50 test questions reviewed by a human subject-matter reviewer.
4. All answer citations checked against the original documents.
5. Translation samples reviewed by competent human speakers.
6. Privacy notice, terms, legal disclaimer and incident contact published.
7. Security review of Supabase Row Level Security and Edge Functions completed.

The target of 10 documents is an initial quality gate, not a claim about the total number of applicable bylaws.
