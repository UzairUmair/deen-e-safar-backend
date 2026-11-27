import OpenAI from 'openai';

export function createFreeModelProvider(env, transport = {}) {
  const configured = Boolean(env.FREEMODEL_API_KEY);
  const client = configured ? new OpenAI({
    apiKey: env.FREEMODEL_API_KEY,
    baseURL: env.FREEMODEL_BASE_URL || 'https://freemodel.in/v1',
    timeout: env.AI_REQUEST_TIMEOUT_MS || 45000,
    maxRetries: 0,
    ...transport,
  }) : null;
  return {
    configured,
    async complete(messages, signal, options = {}) {
      if (!client) throw Object.assign(new Error('Provider unavailable'), {code: 'NOT_CONFIGURED'});
      const response = await client.chat.completions.create({
        model: env.FREEMODEL_MODEL || 'grok-4.7',
        messages: options.schema ? [
          ...messages,
          {role: 'system', content: 'Return only JSON conforming to this schema: ' + JSON.stringify(options.schema)},
        ] : messages,
        max_tokens: env.FREEMODEL_MAX_COMPLETION_TOKENS || 4096,
        response_format: {type: 'json_object'},
        stream: false,
      }, {signal});
      const usage = response.usage;
      options.onUsage?.({
        provider: 'freemodel', model: response.model,
        ...(usage ? {inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens,
          totalTokens: usage.total_tokens,
          reasoningTokens: usage.completion_tokens_details?.reasoning_tokens} : {}),
      });
      const choice = response.choices?.[0];
      if (choice?.finish_reason !== 'stop' || !choice.message?.content) {
        throw Object.assign(new Error('Incomplete provider response'), {code: 'INCOMPLETE_RESPONSE'});
      }
      return choice.message.content;
    },
  };
}
