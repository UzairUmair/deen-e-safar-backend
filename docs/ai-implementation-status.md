# AI implementation status — 26 November 2026

The existing shared FreeModel/Groq integration is extended locally. No push or deployment has been performed for this upgrade.

Implemented: atomic MongoDB raw-token budgets and reservations, conservative unknown-usage reconciliation, separate provider limits, cross-instance user/provider leases, persistent user-scoped idempotency, narrowly allowlisted non-personal chat caching, persistent reusable Academy caching, exact approved-reference lookup, bounded recent context, answer modes, authenticated POST SSE with validated progressive delivery, cancellation, source-rechecked request replay, and protected admin diagnostics.

No new historical evidence has been approved. The live database connection succeeds, but `deen_e_safar.sourcepassages` contained zero documents during the read-only audit. Full Seerah/Sahaba/history narratives therefore remain unavailable pending licensed reviewed evidence. The source-review workflow already supports adding passages without rebuilding the tutor.

Production activation remains separate: live FreeModel completion passed; the separate upstream streaming probe failed validation. The application deliberately buffers normal completion and progressively delivers only validated text. Production proxy streaming has not been tested because deployment is not authorized.

See ai-upgrade-final-report.md for verification and known limitations.

Ordinary conversation is now model-backed and separate from religious evidence requirements. Latest suites: 92 backend and 127 frontend tests. A new bounded live run verified both a FreeModel conversational reply and a Groq fallback contextual reply; full results and the preceding failed diagnostics are in ai-upgrade-final-report.md.
