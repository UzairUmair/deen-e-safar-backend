# FreeModel integration

Server startup selects FreeModel grok-4.7 by default. The official OpenAI SDK uses https://freemodel.in/v1 with maxRetries zero, JSON-object output and 4096 completion tokens. Academy JSON schemas are supplied as instructions and application validators remain mandatory. Truncated or empty answers fail. Reasoning content is never returned. Missing keys leave the provider unconfigured. Groq may operate through the explicit fallback policy.

There is no primary retry and at most one fallback attempt. Eligible errors are quota/rate limits, selected server errors, connection failures and missing primary configuration. Authentication and invalid requests fail directly. Cancellation stops fallback. The shared deadline bounds both attempts. Distributed MongoDB concurrency leases and persistent atomic token reservations now supplement the process guard. See ai-token-budget.md. With fallback configured the primary uses AI_PRIMARY_TIMEOUT_MS (default 30000) within the overall 45000 ms deadline, leaving room for fallback. Without fallback it uses the full shared deadline.

The official documentation says max_tokens below 2048 is raised and reasoning counts within completion tokens. No reasoning-effort parameter or strict JSON-schema response format is sent. The application now offers authenticated validated progressive SSE delivery after buffered completion. A separate live upstream-stream probe failed validation; see freemodel-live-testing.md.

References checked 26 November 2026
- https://freemodel.in/docs/chat-completions
- https://freemodel.in/docs/reasoning
- https://freemodel.in/models/grok-4-7
- https://freemodel.in/docs/errors

Privacy review found upstream forwarding and upstream retention policies apply. Provider logs can include truncated error fragments. Terms require users to be at least 16 and prohibit redistribution of API access without agreement. Operator review of the educational product and intended users remains required before production traffic.
- https://freemodel.in/privacy
- https://freemodel.in/terms

Ordinary conversation now uses the same provider without requiring religious source passages. See the latest follow-up section in ai-upgrade-final-report.md for live FreeModel and Groq generation results, JSON compatibility and limits.
