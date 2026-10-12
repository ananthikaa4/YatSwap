/**
 * Thin Groq client (OpenAI-compatible Chat Completions API).
 *
 * Called ONLY from the server, so GROQ_API_KEY never reaches the browser.
 *   POST https://api.groq.com/openai/v1/chat/completions
 *
 * The default model (openai/gpt-oss-120b) is a reasoning model: it spends
 * some tokens "thinking" before answering. We ask for low reasoning effort,
 * keep the reasoning out of the reply, and leave enough token budget for
 * the visible answer.
 */
'use strict';

const axios = require('axios');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const http = axios.create({
  baseURL: env.groq.url,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

const isConfigured = () => env.groq.configured;

/** Models that accept the reasoning controls (see Groq "Reasoning" docs). */
const isGptOss = (model) => model.startsWith('openai/gpt-oss');
const isQwen = (model) => model.startsWith('qwen/');

/** Extra request fields per model family. */
function reasoningParams(model) {
  if (isGptOss(model)) return { reasoning_effort: 'low', include_reasoning: false };
  if (isQwen(model)) return { reasoning_effort: 'none' };
  return {};
}

/** Remove any <think>...</think> block a model may emit inline. */
const stripThinking = (text) => text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

/**
 * @param {{role:'system'|'user'|'assistant', content:string}[]} messages
 * @param {{temperature?:number, maxTokens?:number}} [opts]  maxTokens = visible answer budget
 * @returns {Promise<string>} the assistant's reply text
 */
async function chatCompletion(messages, { temperature = 0.4, maxTokens = 400 } = {}) {
  if (!isConfigured()) throw new ApiError(503, 'YatriBot is unavailable right now. Please try again later.');

  const model = env.groq.model;
  // Reasoning tokens count towards the completion limit, so add headroom.
  const budget = isGptOss(model) ? maxTokens + 1200 : maxTokens;

  try {
    const { data } = await http.post(
      '',
      { model, messages, temperature, max_completion_tokens: budget, ...reasoningParams(model) },
      { headers: { Authorization: `Bearer ${env.groq.apiKey}` } }
    );
    const text = stripThinking(data?.choices?.[0]?.message?.content || '');
    if (!text) throw new Error(`Empty response from Groq (finish_reason: ${data?.choices?.[0]?.finish_reason})`);
    return text;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const status = err.response?.status;
    // Log the upstream reason server-side; never forward it (may echo the key/prompt).
    if (!env.isTest) {
      // eslint-disable-next-line no-console
      console.error('[groq] request failed:', status, err.response?.data?.error?.message || err.message);
    }
    // Configuration problems (bad key / model) are logged above; users get a neutral message.
    if ([400, 401, 403, 404].includes(status)) throw new ApiError(503, 'YatriBot is unavailable right now. Please try again later.');
    if (status === 429) throw new ApiError(503, 'YatriBot is busy right now. Please try again in a minute.');
    throw new ApiError(502, 'YatriBot could not reach the AI service. Please try again.');
  }
}

/** Lightweight connectivity check used by `npm run check:integrations`. */
async function listModels() {
  const { data } = await axios.get('https://api.groq.com/openai/v1/models', {
    headers: { Authorization: `Bearer ${env.groq.apiKey}` },
    timeout: 15000,
  });
  return (data?.data || []).map((m) => m.id);
}

module.exports = { chatCompletion, isConfigured, listModels, stripThinking };
