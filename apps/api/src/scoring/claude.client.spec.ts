import Anthropic from '@anthropic-ai/sdk';
import { isSetupError, totalUsage } from './claude.client.js';

describe('isSetupError', () => {
  // generate() builds the same error class the SDK throws for that status,
  // so this needs no network.
  it.each([
    [400, true], // a malformed request, or no credit left
    [401, true],
    [403, true],
    [404, true], // an unknown model
    [429, false],
    [500, false],
    [529, false], // overloaded
  ])('HTTP %i stops the run: %s', (status, stops) => {
    const error = Anthropic.APIError.generate(status, {}, 'x', new Headers());
    expect(isSetupError(error)).toBe(stops);
  });

  it('lets network and other errors through, so they fail one posting', () => {
    expect(
      isSetupError(new Anthropic.APIConnectionError({ message: 'hang up' })),
    ).toBe(false);
    expect(isSetupError(new Error('boom'))).toBe(false);
  });
});

describe('totalUsage', () => {
  it('uses the top-level numbers when there is one attempt', () => {
    expect(
      totalUsage({
        input_tokens: 1600,
        output_tokens: 450,
        cache_read_input_tokens: 2474,
        cache_creation_input_tokens: 0,
        iterations: null,
      }),
    ).toEqual({
      inputTokens: 1600,
      outputTokens: 450,
      cacheReadTokens: 2474,
      cacheWriteTokens: 0,
    });
  });

  it('adds up every attempt after a refusal fallback', () => {
    const refused = {
      input_tokens: 1600,
      output_tokens: 120,
      cache_read_input_tokens: 2474,
      cache_creation_input_tokens: 0,
    };
    // Each model has its own cache, so the fallback model writes it again.
    const fallback = {
      input_tokens: 1600,
      output_tokens: 450,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 2474,
    };

    // The top level only covers the attempt that wrote the reply.
    expect(
      totalUsage({ ...fallback, iterations: [refused, fallback] }),
    ).toEqual({
      inputTokens: 3200,
      outputTokens: 570,
      cacheReadTokens: 2474,
      cacheWriteTokens: 2474,
    });
  });

  it('counts missing cache numbers as 0', () => {
    expect(
      totalUsage({
        input_tokens: 10,
        output_tokens: 5,
        cache_read_input_tokens: null,
        cache_creation_input_tokens: null,
        iterations: [],
      }),
    ).toEqual({
      inputTokens: 10,
      outputTokens: 5,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
  });
});
