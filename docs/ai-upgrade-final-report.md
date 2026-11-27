# AI upgrade final report — 26 November 2026

## Implemented locally

FreeModel remains primary through the existing official-SDK adapter, requesting grok-4.7 with JSON-object output, bounded completion and no automatic primary retry. Groq remains a single eligible fallback using the same evidence and validators. Authentication/request/citation failures do not trigger fallback. Cancellation and the shared deadline stop further attempts. When fallback is configured, the primary now has a configurable 30-second deadline inside the shared 45-second request window, leaving time for Groq. Without fallback it receives the full shared deadline.

The production startup path now initializes atomic MongoDB budget/reservation/event models, global/provider/user concurrency leases and recovery. Independent provider daily/monthly budgets plus shared user daily limits cannot allocate the same remaining allowance concurrently. Unknown submitted usage is conservatively charged. Reported reasoning is not added to total usage again. Internal raw-token ceilings are not the provider account balance or financial billing limits.

Chat and Academy receive persistent UUID idempotency. Opted-in chat response replay is owner-scoped and rechecks current sources/conversations. Without chat-history consent, only request-control metadata is retained, not private answer content. Existing legacy requests without a UUID remain compatible but cannot be deduplicated.

Narrow public FAQ caching and reusable Academy explanations use source/prompt/language/mode/model versioning. Private context/questions are excluded. Exact approved Quran/Hadith lookups, greetings and supported app-navigation questions bypass generation. Short follow-ups use bounded recent context; no extra summarization/language-detection model call is made. A normal educational cache miss makes one completion call, with at most one eligible fallback.

The existing composer adds Auto/Quick/Detailed/Guided Learning selection, genuine operation statuses, validated progressive SSE delivery, Stop, safe explicit retry and mobile spacing. Copy, references, history, bounded context and Academy links remain. Guided chat teaches one supported step; actual saved course progress and quizzes remain in the existing owner-authorized Academy rather than being falsely claimed by chat.

GET /api/admin/ai/diagnostics is protected by the existing trusted-admin gate and returns internal budgets, usage accuracy, request counts, cache replays, fallback information and historical last success. It exposes neither credentials nor raw conversations. The 350-image library was preserved, with no regeneration.

## Verification evidence

- Backend: 67 tests passed, including replica-set transactions, simultaneous reservations, provider-separated budgets, shared user allowance, window reset, restart recovery, idempotent settlement, distributed leases, duplicate IDs, history-disabled non-retention, fallback accounting and cancellation. Existing Firebase/auth/ownership/source review/quiz/delete tests also pass.
- Frontend: 126 tests passed, including stream parsing, malformed/incomplete EOF rejection, UTF-8 chunks, answer mode, operation status and Stop. Lint, TypeScript and production static build passed; a test-only TypeScript option error found during checking was corrected.
- Browser: 21 combinations (seven widths, English/Urdu/Roman Urdu), four mode choices and a mocked guest greeting passed. Desktop/mobile screenshots were inspected. This browser check does not certify real Google OAuth or deployed SSE.
- Image preparation confirmed 350 approved unique originals and their responsive renditions. Dedicated image validation also passed: seven categories with 50 approved originals each.
- Evaluation: all 108 existing planned questions passed offline readiness/catalog checks. Independently reviewed factual answers: zero. No religious-accuracy pass percentage is claimed.
- Secret scans pass for tracked/unignored source. Credentials remain only in ignored backend test configuration; .env is preserved.

## Live checks and limits

FreeModel authentication and an English source-grounded JSON completion passed with model grok-4.7: 343 input, 1748 completion, 2091 total, including 561 reasoning tokens; latency 41441 ms. The second request, a Roman Urdu upstream-stream probe, failed validation. Its final usage was not captured, so the combined total across both calls is unknown. The two-completion test cap was respected; no further completion calls were made.

Groq models-list authentication passed. The existing fallback model openai/gpt-oss-120b appears in the available-model list. Groq fallback generation/quota failures were tested with mocks, not a paid live completion.

The supplied MongoDB connection succeeded. A read-only aggregate found zero documents in deen_e_safar.sourcepassages. No production evidence was inserted or approved. All backend categories therefore currently lack eligible evidence, while separately bundled Quran Explorer data remains intact. Historical causation, Seerah, Sahaba, Tafsir and disputed reports cannot be described as comprehensively supported. Existing historical outlines remain awaiting licensed scholarly review.

## Production readiness and remaining external work

This upgrade is not deployed. Vercel stream behavior, proxy buffering and function duration require an explicitly authorized deployment verification. The normal application uses buffered completion plus validated progressive delivery, independently of the failed experimental upstream stream. Slow requests can still exceed the configured 45-second deadline; no answer or fallback is fabricated after timeout.

The operator must populate and approve licensed evidence, review religious/language evaluation outputs, verify the real FreeModel allowance and billing boundaries, and confirm third-party gateway terms/privacy for the intended users before production activation. Calendar UTC windows are internal controls only. Current source review safeguards remain unchanged. Deterministic IDs and quotation checks do not certify paraphrase entailment or scholarly correctness.

Required configuration is documented in .env.example and ai-token-budget.md. No frontend key is required. The supplied test credentials are in ignored .env.ai-test; use explicit Node environment layering for deliberate local testing. They have not been sent to Vercel by this task. No secret is printed here.

Both sibling repositories remain on codex/ai-assistant with local uncommitted changes, including the preserved earlier Account/Academy refinements. No commit, GitHub push or deployment was made. The old combined checkout was not modified.


## Greeting and composer follow-up fix

The screenshot message “Assalamualikum kia hal hai bhai” was incorrectly classified as education because the greeting matcher only allowed standalone, spaced salutations. It now accepts common joined/spelling variants and bounded small-talk phrases, while a greeting followed by a substantive question still uses evidence retrieval. “Hi” is now accepted consistently by composer and authenticated validation. Guest and authenticated SSE regression tests confirm a greeting response with zero model calls.

A scoped composer grid separates the textarea from language/style labels, removes the duplicate inner focus frame, and keeps controls inside the form. Conversation height adapts to the viewport; mobile Send remains above navigation when focused. Browser checks passed for 30 combinations of five widths, two heights and three response languages, including exact real-backend greeting, control geometry, clickable Send and synthetic long-answer scrolling. The long reply was a layout fixture, not generated religious content.

Backend suite now has 70 passing tests; the affected API tests also pass after the Hi boundary correction. Frontend has 126 passing tests, with lint and typecheck passing. Both local servers remain running. Approved-source eligibility was not weakened: substantive religious questions still require eligible reviewed evidence.


## Model-backed ordinary conversation follow-up

The second screenshot exposed a broader problem: a question about what the assistant knows about the user was sent through religious retrieval. Ordinary conversation now uses the existing shared FreeModel/Groq provider, bounded question/history and the same persistent controls. It does not require a scripted question. General replies carry mode conversation and no religious citations, with an AI conversation label that persists in saved history. No shared answer cache stores these private replies. Questions and history have email/API-credential redaction before this conversation request; private profile fields are never fetched or forwarded.

The model uses a constrained JSON contract. A live failure revealed that a provider could omit the new kind field while returning a valid existing answer/sourceIds/limitations response. Validation now accepts that existing shape for ordinary replies while still requiring empty source IDs and rejecting invented links, sacred references, credential material and religious teaching markers. Explicit religious questions and related follow-ups continue through reviewed evidence. Ambiguous questions for which the model requests evidence return a limited answer, not fabricated citations. These are prompt/heuristic boundaries, not proof of exhaustive semantic classification; independent evaluation remains needed.

The final bounded live run passed both scenarios: the exact Roman Urdu screenshot question, then Urdu recall of a synthetic name supplied in chat context. FreeModel grok-4.7 completed the first in 26386 ms, reporting 650 input, 2036 completion and 2686 total tokens. On the second, the primary timed out at 30 seconds and Groq openai/gpt-oss-120b completed in about 850 ms; end-to-end 30958 ms, reported 592 input, 175 completion, 767 total. Thus the final run had three provider attempts for two logical questions. Known reported usage was 3453 raw tokens; the timed-out primary had unknown usage and the isolated ledger conservatively accounted 6428, leaving zero reserved tokens. The ledger used a temporary replica set, not production records.

Two earlier diagnostic logical requests failed the JSON contract before its correction. Their combined provider usage was not captured; the final-run totals are not a total for all debugging traffic. No further live completion sweep was run. The live command is capped at two logical questions and at most four provider attempts per invocation; ordinary automated tests use mocks.

Latest verification: 92 backend tests and 127 frontend tests passed, including ordinary wording variants, context/redaction, source boundary, provider failures, private history, transport modes and schema compatibility. Lint, typecheck and build passed. The local backend health now distinguishes conversationAI from source-grounded generation. No claim is made that every possible question, language nuance or religious claim has been tested. Source review and deployed transport verification remain outstanding. No push or deployment was performed.

## Approved general educational explanations — local verification, 27 November 2026

The user approved clearly labelled AI explanations with uncertainty when reviewed sources are unavailable. This is enabled locally in ignored .env.ai-test; production defaults and deployment are unchanged. Exact sacred-text/reference lookup still requires eligible sources. General education returns mode education, verification not-source-verified and no citation cards. Ordinary chat remains mode conversation. The frontend displays the unchecked-source label and safely renders a small Markdown subset with headings and lists.

Groq strict JSON transport now requires every property without mutating the application schema. This fixes a fallback rejection observed with openai/gpt-oss-120b. The primary has a bounded thirty-second attempt within the shared deadline, leaving room for fallback. Local per-user daily tokens were raised to 30,000; provider caps remain unchanged.

The final bounded live educational run returned answers for the exact Roman Urdu Badr question and a contextual causes follow-up. Both used Groq fallback after primary timeouts, taking about thirty-two seconds each. Successful Groq responses reported 2,909 raw tokens total; timed-out primary usage was unknown and conservatively accounted at 20,663 tokens in the isolated ledger. No reservation remained open. These numbers describe that final run, not all earlier debugging traffic. Temporary MongoDB replica sets isolated test records from production data.

Review caught wrong dates and a caravan-ownership reversal in earlier generated answers. Unchecked mode now omits numeric dates/counts and includes a provenance-documented editorial consistency hint for Badr. That hint is not scholarly approval or a verified source passage. The final responses passed delivery/schema/status checks, but still contained wording and historical framing requiring review. This is not a certification of factual accuracy or exhaustive coverage.

Latest automated verification: 101 backend tests and 130 frontend tests passed. Frontend lint and typecheck passed. Both source secret checks and whitespace checks passed. Local backend health is ready with generalEducationAI true; the reviewed source collection remains empty. No commit, push, or deployment was performed.

Browser follow-up passed: the exact greeting reached the real backend, and thirty responsive language/viewport combinations passed composer geometry, unobstructed Send, single focus frame, unchecked-AI label, formatted heading and long-answer scrolling checks. The long answer was a layout fixture and used no model calls. The first browser attempt failed while local services were stopped; a startup navigation timeout occurred on the next attempt. After both servers were ready the complete check passed. Optimized production compilation, TypeScript and static page generation completed successfully.

## FreeModel allowance and follow-up fix — 27 November 2026

The screenshot was an internal budget refusal, not an exhausted FreeModel account. A read-only audit of the actual deen_e_safar database found user-day consumed 22,435 of 30,000 tokens, leaving 7,565. Two primary timeouts conservatively accounted 19,734 tokens and two successful Groq fallbacks used 2,701. Another full reservation did not fit. No ledger history was cleared or refunded.

A bounded direct FreeModel request succeeded and its response header reported 1,979,408 remaining tokens at that moment. The correct base URL is https://freemodel.in/v1. The official free-plan documentation states 2,000,000 tokens per thirty-day cycle; the internal calendar-month ledger is a separate control and cannot certify the provider balance or billing reset.

Local ignored .env.ai-test now selects FreeModel primary with qwen3.8-omni-flash, a free-plan model whose authenticated model metadata did not advertise reasoning. Grok 4.7 succeeded on a minimal probe but the full follow-up timed out after fifty-five seconds. The replacement passed the exact Thora Easy Wording Mai batao contextual Badr follow-up in 8,781 ms through FreeModel alone: 736 input, 228 output, 964 total tokens, zero reported reasoning tokens, no Groq fallback. Educational status remained not-source-verified with no citation cards. This is a delivery/context check, not scholarly validation. The successful test used an isolated temporary MongoDB replica set seeded with the prior-spending fixture; it did not edit production users or evidence.

Local user-day and FreeModel-day caps are now 200,000, while the 1,800,000 FreeModel monthly safety cap and Groq caps remain in place. These are maximum allowances, not scheduled spending; they do not guarantee a month of usage. Unknown submitted usage remains conservatively accounted. FreeModel receives up to fifty seconds within a sixty-second overall provider deadline, retaining fallback time. Removed the service's conflicting hard-coded forty-five-second cutoff. Quick mode instructions are now sent for general explanations as well.

Budget errors identify the app scope and UTC reset time instead of implying the provider account is empty. A regression test proves a configured limit increase preserves all prior consumed usage and releases reservations correctly. All 102 backend tests pass; source secret and whitespace checks pass. The backend was restarted with the new local configuration and reports ready. No GitHub push, Vercel configuration change, or deployment was performed.

References: https://freemodel.in/docs/free-plan ; https://freemodel.in/docs/usage-and-billing ; https://freemodel.in/docs/reasoning ; https://freemodel.in/docs/models . Official metadata and plan availability can change; the authenticated live checks above record this run only.

## Automatic account chat history and simplification follow-up — 27 November 2026

Signed-in frontend chat requests now save by default. History lists load automatically on sign-in, saved chats open when selected, and the active chat ID restores after refresh in the same browser tab. Only the selected ID is kept in sessionStorage under an account-specific key; message contents remain on the authenticated backend. New Chat clears that selection without deleting saved conversations. The manual Load saved conversations button and save opt-in checkbox were removed. Guests do not save account history. Existing previously unsaved messages are not backfilled.

Owner-scoped backend persistence now includes greetings, navigation, reference and limited local replies, so the opening greeting is retained. Invalid grounded model outputs remain unsaved. A successful answer is retained if the subsequent history-list refresh fails; the UI reports that the saved history could not refresh rather than inviting a duplicate message. Initial history restoration is guarded against unmount, account changes and New Chat. Existing pagination, rename, delete and ownership checks remain.

The screenshot's simplification wording now inherits its earlier religious topic. An erroneous model conversation label cannot route religious explanatory text into the ordinary conversation validator. Numbered Markdown list markers are normalized to bullets while dates and quantities in content are still rejected. Simplification explicitly requests a few short sentences without adding new historical details. The frontend request timeout now permits the backend's configured sixty-second provider deadline to finish rather than aborting at fifty seconds.

The final bounded live test used FreeModel qwen3.8-omni-flash only, with the exact Easy Wording Mai Samjhao question and Badr context. It completed in 6,543 ms, reporting 899 input and 109 output tokens, 1,008 total, with no Groq fallback. Both turns were persisted in an isolated temporary test database. An earlier diagnostic run also passed delivery/persistence but expanded the answer; the final run followed the short-answer instruction. Neither run certifies historical correctness; generated qualitative framing still needs review and retains the unchecked-source label.

Verification: 105 backend tests and 133 frontend tests passed; the affected nine educational and nine frontend assistant tests passed again after final prompt/cleanup edits. Tests cover automatic history retrieval, active-chat restoration, save-by-default continuation, greeting persistence, ownership, numbered list normalization and history-refresh failure. Thirty responsive layout combinations passed against the local application. Lint and typecheck passed. No commit, push or deployment was performed.
