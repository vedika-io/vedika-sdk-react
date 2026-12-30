/**
 * The answer stream as screen state, with no React in it: use it directly in a
 * React Native store, or through `useAskVedikaStream`.
 */
import { askUserReplyText } from '@vedika-io/sdk';
import type {
  AnswerCard,
  AnswerChart,
  AnswerFile,
  AnswerLimited,
  AnswerToolCalls,
  AnswerWebSearch,
  AskUser,
  StreamEvent,
  StreamQuestionQuery,
  VedikaClient,
} from '@vedika-io/sdk';

export interface AskStreamSnapshot {
  /** The answer so far. */
  data: string;
  loading: boolean;
  error: Error | null;
  /** Set when the model asked the user something; answer with `reply`. */
  askUser: AskUser | null;
  /** The conversation of the last finished turn. */
  conversationId: string | null;
  /**
   * Set when the model called your tools instead of finishing: run them, then `stream` the same
   * question again with `toolTurnId` and `toolResults`.
   */
  toolCalls: AnswerToolCalls | null;
  /** With `show`: the pictures the turn drew. */
  charts: AnswerChart[];
  /** With `show`: the results the turn chose to show as cards. */
  cards: AnswerCard[];
  /** The finished files the turn made: fetch each with the client's `downloadFile(file.id)`. */
  files: AnswerFile[];
  /** Set when the answer was written at a limit. */
  answerLimited: AnswerLimited | null;
  /** With `webSearch`: the pages the answer cites and what the searches cost. */
  webSearch: AnswerWebSearch | null;
  /** With `thinkingSummary`: a short note on how the model reasoned, when the turn had one. */
  thinkingSummary: string | null;
}

/** The one client method the controller calls. */
export type AskStreamClient = Pick<VedikaClient, 'streamQuestion'>;

export interface AskStreamController {
  snapshot(): AskStreamSnapshot;
  subscribe(listener: () => void): () => void;
  /**
   * Ask and read the answer. Resolves with the text, or `null` after an error.
   * `idempotencyKey` is your own key for this request.
   */
  stream(query: StreamQuestionQuery, options?: { idempotencyKey?: string }): Promise<string | null>;
  /** Answer the pending `askUser` question with the picked label(s) or typed words. */
  reply(picks: string | string[], options?: { idempotencyKey?: string }): Promise<string | null>;
  /** Stop the request. The text received so far stays; this is not an error. */
  abort(): void;
  /** Stop and clear everything, including the conversation. */
  reset(): void;
}

/** What a turn gives beside its words; each question starts with none of it. */
const NOTHING_BESIDE = {
  askUser: null,
  toolCalls: null,
  charts: [],
  cards: [],
  files: [],
  answerLimited: null,
  webSearch: null,
  thinkingSummary: null,
} satisfies Partial<AskStreamSnapshot>;

const EMPTY: AskStreamSnapshot = { data: '', loading: false, error: null, conversationId: null, ...NOTHING_BESIDE };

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

  async function run(query: StreamQuestionQuery, options?: { idempotencyKey?: string }): Promise<string | null> {
    stop();
    const mine = new AbortController();
    running = mine;
    lastQuery = query;
    let text = '';
    set({ ...NOTHING_BESIDE, data: '', loading: true, error: null, conversationId: query.conversationId ?? null });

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
      } else if (event.type === 'tool_use') {
        set({ toolCalls: event.data });
      } else if (event.type === 'chart' && event.data) {
        set({ charts: [...state.charts, event.data] });
      } else if (event.type === 'card' && event.data) {
        set({ cards: [...state.cards, event.data] });
      } else if (event.type === 'file' && event.data) {
        set({ files: [...state.files, event.data] });
      } else if (event.type === 'answer_limited') {
        set({ answerLimited: event.data });
      } else if (event.type === 'web_search') {
        set({ webSearch: event.data });
      } else if (event.type === 'thinking_summary') {
        // A part beside the words that cannot be read must never cost the words.
        set({ thinkingSummary: event.data?.text ?? null });
      }
    };

    try {
      const stream = await client.streamQuestion(query, { ...options, signal: mine.signal });
      const answer = await stream.finalAnswer(onEvent);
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
    async reply(picks, options) {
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
      // Photos, files and tool results belong to the turn that sent them; do not send them again.
      const { images: _photos, attachments: _files, toolTurnId: _turn, toolResults: _results, ...context } = lastQuery;
      return run({ ...context, question, conversationId: state.conversationId }, options);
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
