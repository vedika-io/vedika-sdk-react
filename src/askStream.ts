/**
 * The answer stream as screen state, with no React in it: use it directly in a
 * React Native store, or through `useAskVedikaStream`.
 */
import { askUserReplyText } from '@vedika-io/sdk';
import type { AskUser, StreamEvent, StreamQuestionQuery, VedikaClient } from '@vedika-io/sdk';

export interface AskStreamSnapshot {
  /** The answer so far. */
  data: string;
  loading: boolean;
  error: Error | null;
  /** Set when the model asked the user something; answer with `reply`. */
  askUser: AskUser | null;
  /** The conversation of the last finished turn. */
  conversationId: string | null;
}

/** The one client method the controller calls. */
export type AskStreamClient = Pick<VedikaClient, 'streamQuestion'>;

export interface AskStreamController {
  snapshot(): AskStreamSnapshot;
  subscribe(listener: () => void): () => void;
  /** Ask and read the answer. Resolves with the text, or `null` after an error. */
  stream(query: StreamQuestionQuery): Promise<string | null>;
  /** Answer the pending `askUser` question with the picked label(s) or typed words. */
  reply(picks: string | string[]): Promise<string | null>;
  /** Stop the request. The text received so far stays; this is not an error. */
  abort(): void;
  /** Stop and clear everything, including the conversation. */
  reset(): void;
}

const EMPTY: AskStreamSnapshot = { data: '', loading: false, error: null, askUser: null, conversationId: null };

const STOPPED = Symbol('stopped');

export function createAskStreamController(client: AskStreamClient): AskStreamController {
  let state = EMPTY;
  let running: AbortController | null = null;
  let lastQuery: StreamQuestionQuery | null = null;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<AskStreamSnapshot>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const stop = () => {
    running?.abort();
    running = null;
  };

  async function run(query: StreamQuestionQuery): Promise<string | null> {
    stop();
    const mine = new AbortController();
    running = mine;
    lastQuery = query;
    let text = '';
    set({ data: '', loading: true, error: null, askUser: null, conversationId: query.conversationId ?? null });

    const onEvent = (event: StreamEvent) => {
      // A newer question or a stop owns the screen now.
      if (mine.signal.aborted) throw STOPPED;
      if (event.type === 'clause' && typeof event.data.text === 'string') {
        // The API names the separator only when it is not one space. (An SDK before 4.2 has no `event.text`.)
        const { gap } = event.data as { gap?: string };
        text += (gap ?? (text ? ' ' : '')) + event.data.text;
        set({ data: text });
      } else if (event.type === 'ask_user') {
        set({ askUser: event.data });
      }
    };

    try {
      const answer = await (await client.streamQuestion(query, { signal: mine.signal })).finalAnswer(onEvent);
      if (mine.signal.aborted) return text;
      running = null;
      set({ data: answer.answer, loading: false, conversationId: answer.conversationId ?? state.conversationId });
      return answer.answer;
    } catch (cause) {
      // Stopped by the user or replaced by a newer question: not a failure.
      if (mine.signal.aborted) return text;
      running = null;
      set({ loading: false, error: cause instanceof Error ? cause : new Error(String(cause)) });
      return null;
    }
  }

  return {
    snapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    stream: run,
    async reply(picks) {
      if (!lastQuery || !state.conversationId) {
        set({ error: new Error('There is no question to answer: stream a question first') });
        return null;
      }
      let question: string;
      try {
        question = askUserReplyText(picks);
      } catch (cause) {
        set({ error: cause as Error });
        return null;
      }
      // Photos belong to the turn that sent them; do not upload them again.
      const { images: _sent, ...context } = lastQuery;
      return run({ ...context, question, conversationId: state.conversationId });
    },
    abort() {
      if (!running) return;
      stop();
      set({ loading: false });
    },
    reset() {
      stop();
      lastQuery = null;
      set(EMPTY);
    },
  };
}
