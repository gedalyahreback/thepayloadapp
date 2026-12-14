# Deployment QA retrofit — 2026-12-14

Scope: Android 0.1.3 (versionCode 4), SDK 35, Java 17.
Canonical directory: thepayloadapp/main/directory.json. Baseline production API returned revision 37, 2227 organizations and Attis Aviation; UI/device not verified.
Owner: project maintainer. Release decision: BLOCKED pending mandatory verification.

| Requirement | Baseline / change | Priority | Verification |
|---|---|---|---|
| Build and static checks | Existing build; new QA workflow | P1 | CI build, syntax, Android lint; NOT RUN |
| Data integrity and sync | Existing validators; regression tests added; cache-write defect corrected | P1 | CI fixtures and actual browser/device; NOT RUN |
| Dependency reproducibility | Gradle wrapper checksum present; dependency locking absent | P1 | Generate/review lockfile or dependency verification; NOT RUN |
| Security | Manifest prohibits cleartext and backup; dependency audit missing | P0 | Secret scan, dependency review, authorization; NOT RUN |
| Authentication | Email OTP and LinkedIn native flows documented | P0 | Isolated test accounts, redirects, session, permissions; NOT RUN |
| End-to-end | No automated UI/device suite observed | P1 | Search Attis, filters, profile, cache quota, offline restart/reconnect; NOT RUN |
| Observability | Existing sync diagnostics; no verified metrics/alerts | P1 | Safe synthetic event, latency/freshness/error rates; NOT RUN |
| Release gates | Workflow added, enforcement not verified | P1 | Required successful CI, preview/staged checks, production smoke; BLOCKED |
| Rollback | Git history available | P1 | Retain prior signed artifact; avoid uninstall/data loss; forward fix with incremented versionCode; NOT RUN |
| Accessibility/performance | Not audited | P2 | Keyboard/RTL/mobile, latency budgets, representative device; NOT RUN |

## Release procedure
Run QA workflow on PR; review actual results and fix failures. Do not approve release solely because Vercel is Ready or Gradle builds. Verify canonical revision and changed record against deployed endpoint and actual UI. Exercise sign-in/out and access boundaries using test accounts; do not send real messages or modify production data. Check offline/reconnect and local additions. Record deployment ID/commit, test evidence, error logs and rollback target. No production release or Play upload from this retrofit branch. Never expose secrets in logs.
