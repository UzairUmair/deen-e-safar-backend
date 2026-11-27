# Bounded live verification

Credentials supplied for this task are stored only in the ignored backend .env.ai-test file. The existing .env file was preserved. No secrets are committed or copied into frontend configuration. To reproduce deliberately, use Node 24 with --env-file-if-exists=.env --env-file=.env.ai-test scripts/verify-ai-live.js. Normal npm run verify:ai:live reads .env and requires AI_LIVE_TEST_ENABLED=true plus a privately configured key.

The command sends at most two requests, 2048 completion tokens each, with no SDK retry or Groq fallback. It stops on first failure. It uses a clearly identified controlled Quran 2:153 repository fixture, not a newly approved production source. Tests never deliberately exhaust real quotas. Do not run it as part of ordinary CI.

Observed 26 November 2026:
- Request 1: FreeModel authentication and grok-4.7 completion succeeded. English source-grounded JSON passed deterministic reference checks. Latency 41441 ms. Reported input 343, completion 1748, total 2091, reasoning 561. Reasoning is included within completion; not added again. This does not establish independent religious accuracy.
- Request 2: Roman Urdu upstream-stream probe failed STREAM_VALIDATION_FAILED. No successful language/stream certification is claimed. Its usage was not captured in the failed run; total spending across both requests is therefore unknown. No further live provider calls were made.
- MongoDB read-only coverage audit connected successfully and found zero sourcepassages documents. No source approval or production-data write was performed.

The normal application uses nonstreaming provider completion followed by validated progressive SSE delivery. The failed upstream-stream experiment does not certify that transport and does not bypass application citation checks. The smoke command now emits safe finish/length/usage diagnostics on any future explicitly enabled run without printing generated text or reasoning.

Gateway official references checked: https://freemodel.in/docs/chat-completions, https://freemodel.in/docs/reasoning, https://freemodel.in/docs/usage-and-billing. Official billing documentation distinguishes raw usage from multiplied plan-token billing; the internal ledger is not an authoritative balance. Account-specific allowance and renewal date remain unverified.

Groq authentication was also verified through models.list, with zero Groq completion calls. Configured model openai/gpt-oss-120b was available. This is an authentication/model-availability check, not a generated-answer validation.


Later conversational verification (same date): scripts/verify-conversation-live.js uses an isolated temporary MongoDB replica set and at most two logical questions with one bounded fallback each. The final run passed the exact Roman Urdu screenshot question with FreeModel, then Urdu contextual name recall with a real Groq fallback after primary timeout. Reported successful usage 3453 tokens; timed-out primary usage unknown, conservatively accounted as 6428 in the isolated ledger. These are final-run values, excluding two earlier failed schema-diagnostic questions. Credentials remain in ignored configuration. Full timings and caveats are recorded in ai-upgrade-final-report.md. The ordinary app remains on nonstreaming completion followed by validated progressive delivery.
