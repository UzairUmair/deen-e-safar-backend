# Token optimization

Local greetings and exact approved-reference lookups use zero model calls. Non-personal FAQ and reusable Academy caches avoid repeated calls. Recent conversation text is capped at 2400 characters, with at most two recent user questions used to resolve short follow-ups. Evidence character ceilings are 3200 quick, 5500 guided and 9000 detailed; an individual passage above 4000 characters is excluded. These are measured payload bounds, not tokenizer counts or guaranteed quality targets.

A normal grounded cache miss uses one model completion. No separate model call performs language detection, classification, naming, source-card formatting or image selection. Eligible early provider failures allow one independently budgeted fallback; primary retries remain disabled.

The live English smoke reported 343 input tokens and 2091 total tokens, including 561 reasoning tokens. The prompt is a small controlled fixture and cannot establish a production before/after saving percentage. The second live request failed stream validation and its usage is unknown. No production cache-hit rate or average usage is claimed.

Mocked checks demonstrate one call for two eligible repeated FAQ requests and zero additional calls after an exact reference or local greeting. Request idempotency prevents duplicate provider execution across instances within its 24-hour control window. See ai-token-budget.md for conservative reservations, privacy and legacy-client limitations.
