# AI answer caching

Shared chat caching is deliberately conservative: only exact known public educational FAQ forms, including bounded Roman Urdu Badr-causation aliases, qualify. A Badr significance question does not match a causes answer. Other questions are generated afresh. Any prior conversation context excludes shared chat caching.

Keys include canonical intent-preserving question, language, answer mode, prompt version, primary/fallback model configuration, source hashes and licensing metadata. Sources are retrieved with current review and licensing eligibility before a lookup. Cached output passes the same citation validator and a second eligibility/hash check before delivery. Entries expire after one hour. Do not describe this as semantic vector caching.

Academy caches only reusable step explanations, excluding questions, feedback and quizzes. Shared keys include outline/prompt/model versions, step, language, preferences and source/licensing versions. Existing bounded process-local cache/pending work remains an additional optimization. Progress and assessments remain owner-scoped.

No private prompt text is stored in the shared cache. Personal conversations and Academy questions are excluded. Request replay is separate from caching and respects history consent. Source withdrawal, content or citation-metadata changes invalidate eligibility/version matching. AI_CACHE_ENABLED=false disables persistent and Academy process-local cache access.

Measured mocked case: two separate users asking an eligible FAQ used one provider completion; withdrawing the source prevented cached generation. This is a controlled test, not a production cache-hit-rate estimate.
