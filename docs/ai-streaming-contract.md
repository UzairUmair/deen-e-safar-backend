# Validated progressive delivery

POST /api/ai/chat/stream uses authenticated fetch with JSON input. Firebase tokens stay in Authorization headers. It shares validation, request quotas, ownership, idempotency and the AI service with /api/ai/chat. With AI_STREAMING_ENABLED=false the endpoint returns the compatible JSON response.

SSE events carry JSON data:
- start: transport accepted; not a claim that generation has begun.
- retrieving_sources: actual source retrieval begins.
- generating: actual provider completion begins; omitted on cache/reference/local paths.
- validating: current source eligibility and answer citations are checked.
- usage: reported provider/model/raw usage when present; unavailable fields are omitted.
- delta: {text}; only validated answer text, in bounded chunks.
- citations: {citations}; authoritative application metadata.
- done: {data}; complete final answer including optional conversation/message IDs.
- error: {code,message}; sanitized terminal failure.

Heartbeat comments are transport keepalives, not fake progress. Headers request no caching/transformation or proxy buffering. The server handles backpressure, disconnects and abort propagation. Client parsing rejects malformed data and EOF without done. Hidden reasoning is never sent. Partial progressive UI text is cleared when a request is stopped or fails.

This is buffered, validated progressive delivery, not immediate upstream token streaming. The provider completes first; citations and current source versions are checked; opted-in complete messages are persisted; then validated text is delivered. A disconnect after persistence can leave a completed answer in saved history. Replay never reruns generation automatically. No fallback continuation is appended after visible text.

The local endpoint and parser are tested. A live upstream FreeModel stream did not pass validation; it is not the production delivery mechanism. Vercel proxy behavior and actual deployment duration still require an explicitly authorized preview/production test. Deployment configuration has not been changed or remotely verified.
