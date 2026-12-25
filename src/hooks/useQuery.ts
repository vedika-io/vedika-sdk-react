import { useState, useCallback, useEffect, useMemo } from 'react';
import { useVedikaClient } from '../provider';
import { createAskStreamController } from '../askStream';
import type {
  QuestionQuery,
  EnhancedQuestionQuery,
  QuestionResponse,
  VoiceQuery,
  VoiceResult,
} from '@vedika-io/sdk';

/**
 * Ask Vedika Intelligence a natural language astrology question.
 *
 * Supports both standard and enhanced queries with multi-turn
 * conversations, system selection, and structured responses. With
 * `speed: 'pro-ultra'` a question takes `attachments`, `show`, `tools` and
 * `memoryUserId`; `data` then holds `charts`, `cards`, `files` and, when your tools are
 * needed, `toolTurnId` and `toolUses`.
 *
 * @example
 * ```tsx
 * const { data, loading, error, ask } = useAskVedika();
 *
 * await ask({
 *   question: 'What are my career prospects this year?',
 *   birthDetails: {
 *     datetime: '1990-06-15T14:30:00+05:30',
 *     latitude: 28.6139,
 *     longitude: 77.2090,
 *     timezone: '+05:30',
 *   },
 * });
 * ```
 *
 * `toolChoice` and attachments by link go on the question as written. To make a
 * repeat of the same question safe, pass your own key:
 * `ask(question, { idempotencyKey })`.
 */
export function useAskVedika() {
  const client = useVedikaClient();
  const [data, setData] = useState<QuestionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const ask = useCallback(
    async (
      query: QuestionQuery | EnhancedQuestionQuery,
      options?: { idempotencyKey?: string }
    ): Promise<QuestionResponse | null> => {
      setLoading(true);
      setError(null);
      try {
        const result = await client.askQuestion(query, options);
        setData(result);
        return result;
      } catch (e: any) {
        const err = e instanceof Error ? e : new Error(String(e));
        setError(err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [client]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, loading, error, ask, reset };
}

/**
 * Stream a Vedika Intelligence answer.
 *
 * `data` grows as text arrives. When the model asks the user something,
 * `askUser` holds the questions and `reply` sends the pick. When it needs your
 * own tools, `toolCalls` holds the calls: run them and `stream` the question
 * again with the results. `charts`, `cards`, `files`, `webSearch`, `answerLimited` and
 * `thinkingSummary` hold what came beside the words. `abort` cancels the
 * request. In React Native the whole answer arrives at once.
 *
 * @example
 * ```tsx
 * const { data, askUser, stream, reply, abort } = useAskVedikaStream();
 *
 * await stream({ question: 'Tell me about my Vimshottari Dasha periods.', birthDetails });
 * // later, from the question card
 * await reply('Career');
 * ```
 */
export function useAskVedikaStream() {
  const client = useVedikaClient();
  const controller = useMemo(() => createAskStreamController(client), [client]);
  const [state, setState] = useState(controller.snapshot);

  useEffect(() => {
    setState(controller.snapshot());
    const unsubscribe = controller.subscribe(() => setState(controller.snapshot()));
    // Leaving the screen stops the request.
    return () => {
      unsubscribe();
      controller.abort();
    };
  }, [controller]);

  const { stream, reply, abort, reset } = controller;
  return { ...state, stream, reply, abort, reset };
}

/**
 * Send a voice query (audio input) to Vedika Intelligence.
 *
 * Returns either binary audio (TTS succeeded) or a JSON text fallback.
 *
 * @example
 * ```tsx
 * const { data, loading, send } = useVoice();
 *
 * const audioBlob = new Blob([buffer], { type: 'audio/wav' });
 * const result = await send({
 *   audio: audioBlob,
 *   birthDetails: { ... },
 * });
 * if (result?.kind === 'binary') playAudio(result.audio);
 * ```
 */
export function useVoice() {
  const client = useVedikaClient();
  const [data, setData] = useState<VoiceResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const send = useCallback(
    async (query: VoiceQuery): Promise<VoiceResult | null> => {
      setLoading(true);
      setError(null);
      try {
        const result = await client.askVoice(query);
        setData(result);
        return result;
      } catch (e: any) {
        const err = e instanceof Error ? e : new Error(String(e));
        setError(err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [client]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { data, loading, error, send, reset };
}
