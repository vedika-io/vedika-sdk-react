// A live voice call as a screen sees it, without React. The call itself (microphone, sound, words,
// interruptions, hanging up) is done by the Vedika browser client at VOICE_CALL_CLIENT_URL. This file
// only loads that client, hands it a call link and keeps what a screen shows. No copy of the call is here.
// Browser client reference: https://vedika.io/developers/voice/call-client.html

import type { AnswerCard, AnswerChart } from '@vedika-io/sdk';

/** The browser client of a live call. It is loaded from this address when a call starts. */
export const VOICE_CALL_CLIENT_URL = 'https://vedika.io/js/vedika-call.js';

/** `ready` before the first call and after a call that could not start. */
export type VoiceCallState = 'ready' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended';

export type VoiceCallEndReason = 'hung-up' | 'idle' | 'link-expired' | 'refused' | 'failed';

/** `url` and `token` from `POST /api/v1/voice/call`, made on your server with your API key. */
export interface VoiceCallLinkInput {
  url: string;
  token: string;
}

/** What has been said so far in one stretch of speech. */
export interface VoiceCallWords {
  who: 'caller' | 'vedika';
  text: string;
  final: boolean;
}

export interface VoiceCaption extends VoiceCallWords {
  /** Stays the same while the words of this caption grow; use it as the list key. */
  id: number;
}

/** One finished question and its answer. */
export interface VoiceCallTurn {
  id: string;
  question: string;
  language: string;
  answer: string;
  interrupted: boolean;
  timings: Record<string, number>;
}

/** What the AI drew beside an answer. It comes only when your server made the call link with `show`. */
export type VoiceCallShown =
  /** `chart.dataUrl` is a picture ready for an image, `chart.alt` says it in words. */
  | { id: string; kind: 'chart'; chart: AnswerChart }
  /** The result of the calculation the answer used, to draw in your own design. */
  | { id: string; kind: 'card'; card: AnswerCard };

export interface VoiceCallError {
  code: string;
  /** Plain words that can be shown to the caller. */
  message: string;
  /** Set when one turn could not be answered; the call goes on. */
  turnId?: string;
}

/** The call object of the browser client. */
export interface VoiceCallSession {
  readonly muted: boolean;
  /** How loud the call is right now, from 0 to 1. */
  readonly level: number;
  mute(): Promise<unknown>;
  unmute(): Promise<unknown>;
  sendText(text: string): Promise<void>;
  sendPhoto(file: Blob): Promise<void>;
  end(): Promise<void>;
}

/** The browser client, as loaded from VOICE_CALL_CLIENT_URL. */
export interface VoiceCallClient {
  startCall(options: VoiceCallLinkInput & {
    onState?: (state: VoiceCallState) => void;
    onWords?: (words: VoiceCallWords) => void;
    onTurn?: (turn: VoiceCallTurn) => void;
    onShown?: (shown: VoiceCallShown) => void;
    onError?: (error: { code: string; message: string; turnId: string }) => void;
    onEnding?: (left: { seconds: number }) => void;
    onEnd?: (end: { reason: VoiceCallEndReason }) => void;
  }): Promise<VoiceCallSession>;
}

export interface VoiceCallOptions {
  /** Ask your own server for a new call link. It is called once for every call. */
  getLink: () => Promise<VoiceCallLinkInput>;
  /** Replaces where the browser client comes from, for tests. */
  loadClient?: () => Promise<VoiceCallClient>;
  onTurn?: (turn: VoiceCallTurn) => void;
  onShown?: (shown: VoiceCallShown) => void;
  /** Called once, about a minute before the call link's time is up. */
  onEnding?: (left: { seconds: number }) => void;
  onEnd?: (end: { reason: VoiceCallEndReason }) => void;
}

export interface VoiceCallSnapshot {
  state: VoiceCallState;
  /** `true` once the call is joined: mute, typing and photos work from here until it ends. */
  connected: boolean;
  muted: boolean;
  captions: VoiceCaption[];
  turns: VoiceCallTurn[];
  /** The charts and cards of this call, in the order they came. `id` is the turn each belongs to. */
  shown: VoiceCallShown[];
  /** `true` in the last minute of the call link's time. */
  ending: boolean;
  /** Why the last call ended. */
  endReason: VoiceCallEndReason | null;
  error: VoiceCallError | null;
}

export interface VoiceCallController {
  snapshot(): VoiceCallSnapshot;
  subscribe(listener: () => void): () => void;
  /** Run it from a click or a tap: the browser then asks for the microphone. */
  start(): Promise<void>;
  /** Ends the call, also while it is still connecting. */
  stop(): Promise<void>;
  mute(): Promise<void>;
  unmute(): Promise<void>;
  /** A typed question; it is answered aloud. Resolves `false` when it was not sent. */
  sendText(text: string): Promise<boolean>;
  /** A photo for the next question. Resolves `false` when it was not taken. */
  sendPhoto(file: Blob): Promise<boolean>;
  /** How loud the call is right now, from 0 to 1, whoever speaks. Read it each frame to draw the sound. */
  getLevel(): number;
}

const PLAIN_ERRORS: Record<string, string> = {
  MICROPHONE_BLOCKED: 'The microphone is blocked. Allow it for this page and try again.',
  CALL_LINK_EXPIRED: 'This call link has expired. Please try again.',
  CALL_CONNECT_FAILED: 'The call could not connect. Check your network and try again.',
  CALL_LINK_FAILED: 'The call could not be started. Please try again.',
  VOICE_CLIENT_LOAD_FAILED: 'The call could not be loaded. Check your network and try again.',
  VOICE_MUTE_FAILED: 'The microphone could not be switched. Please try again.',
  VOICE_TEXT_TOO_LONG: 'Your message is too long. Please make it shorter.',
  VOICE_TEXT_FAILED: 'Your message could not be sent. Please try again.',
  VOICE_PHOTO_UNSUPPORTED: 'Please send a JPEG, PNG or WebP photo.',
  VOICE_PHOTO_TOO_LARGE: 'The photo is larger than 5 MB.',
  VOICE_PHOTO_FAILED: 'The photo could not be sent. Please try again.',
};

/** The error's own code when it has one, else `fallback`, always with plain words. */
function plain(error: unknown, fallback: string): VoiceCallError {
  const given = (error as { code?: unknown } | null | undefined)?.code;
  const code = typeof given === 'string' && given ? given : fallback;
  return { code, message: PLAIN_ERRORS[code] ?? PLAIN_ERRORS[fallback] };
}

/** Loads the browser client. The address is left to the browser, so your bundler does not fetch it. */
export function loadVoiceCallClient(): Promise<VoiceCallClient> {
  const address: string = VOICE_CALL_CLIENT_URL;
  return import(/* webpackIgnore: true */ /* @vite-ignore */ address) as Promise<VoiceCallClient>;
}

const READY: VoiceCallSnapshot = {
  state: 'ready',
  connected: false,
  muted: false,
  captions: [],
  turns: [],
  shown: [],
  ending: false,
  endReason: null,
  error: null,
};

/** One screen's calls, one at a time. `useVoiceCall` is this with React around it. */
export function createVoiceCallController(options: VoiceCallOptions): VoiceCallController {
  let state = READY;
  let session: VoiceCallSession | null = null;
  /** The call the screen shows. A call that is no longer this one says nothing more. */
  let current = 0;
  let captionId = 0;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<VoiceCallSnapshot>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };
  const on = () => state.state !== 'ready' && state.state !== 'ended';

  function ended(reason: VoiceCallEndReason) {
    session = null;
    set({
      state: 'ended',
      connected: false,
      muted: false,
      ending: false,
      endReason: reason,
      captions: state.captions.map((caption) => (caption.final ? caption : { ...caption, final: true })),
    });
    options.onEnd?.({ reason });
  }

  /** Words of one speaker grow in one caption until they are final. */
  function heard(words: VoiceCallWords) {
    let open = -1;
    state.captions.forEach((caption, index) => {
      if (caption.who === words.who && !caption.final) open = index;
    });
    const caption = { who: words.who, text: words.text, final: words.final };
    set({
      captions: open < 0
        ? [...state.captions, { id: ++captionId, ...caption }]
        : state.captions.map((old, index) => (index === open ? { id: old.id, ...caption } : old)),
    });
  }

  async function start(): Promise<void> {
    if (on()) return;
    const mine = ++current;
    const live = () => mine === current;
    let step = 'VOICE_CLIENT_LOAD_FAILED';
    session = null;
    set({ ...READY, state: 'connecting' });
    try {
      const client = await (options.loadClient ?? loadVoiceCallClient)();
      if (!live()) return;
      step = 'CALL_LINK_FAILED';
      const link = await options.getLink();
      if (!live()) return;
      if (!link?.url || !link?.token) throw new Error('the call link has no url or token');
      step = 'CALL_CONNECT_FAILED';
      const joined = await client.startCall({
        url: link.url,
        token: link.token,
        onState: (next) => {
          if (!live() || state.state === 'ended') return;
          // A new question is being answered, so what went wrong before is over.
          set(next === 'thinking' ? { state: next, error: null } : { state: next });
        },
        onWords: (words) => { if (live()) heard(words); },
        onTurn: (turn) => {
          if (!live()) return;
          set({ turns: [...state.turns, turn] });
          options.onTurn?.(turn);
        },
        onShown: (shown) => {
          if (!live()) return;
          set({ shown: [...state.shown, shown] });
          options.onShown?.(shown);
        },
        onError: ({ code, message, turnId }) => {
          if (live()) set({ error: { code, message: message || 'That could not be answered. Please ask again.', turnId } });
        },
        onEnding: (left) => {
          if (!live()) return;
          set({ ending: true });
          options.onEnding?.(left);
        },
        onEnd: ({ reason }) => { if (live()) ended(reason); },
      });
      // Stopped or replaced while it was connecting, or over before it began.
      if (!live() || !on()) {
        await joined.end();
        return;
      }
      session = joined;
      set({ connected: true, muted: joined.muted });
    } catch (error) {
      if (!live()) return;
      current += 1;
      // The room may report its own end first; a call that never began is an error, not an ended call.
      set({ state: 'ready', connected: false, endReason: null, error: plain(error, step) });
    }
  }

  async function stop(): Promise<void> {
    if (!on()) return;
    const joined = session;
    if (joined) {
      try {
        await joined.end(); // the client reports the end
        return;
      } catch {
        // The room did not close cleanly; for this screen the call is over all the same.
      }
    }
    if (!on()) return;
    current += 1;
    ended('hung-up');
  }

  /** Runs one thing on the joined call and shows in plain words why it did not work. */
  async function onCall(fallback: string, act: (joined: VoiceCallSession) => Promise<unknown>): Promise<boolean> {
    const joined = session;
    if (!joined) return false;
    try {
      await act(joined);
      if (session !== joined) return true;
      set({ muted: joined.muted, error: null });
      return true;
    } catch (error) {
      if (session === joined) set({ error: plain(error, fallback) });
      return false;
    }
  }

  return {
    snapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start,
    stop,
    mute: async () => { await onCall('VOICE_MUTE_FAILED', (joined) => joined.mute()); },
    unmute: async () => { await onCall('VOICE_MUTE_FAILED', (joined) => joined.unmute()); },
    sendText: async (text) => {
      if (!text.trim() || !session) return false;
      // What was being said aloud is over: the typed question gets a caption of its own.
      set({ captions: state.captions.map((c) => (c.who === 'caller' && !c.final ? { ...c, final: true } : c)) });
      return onCall('VOICE_TEXT_FAILED', (joined) => joined.sendText(text));
    },
    sendPhoto: (file) => onCall('VOICE_PHOTO_FAILED', (joined) => joined.sendPhoto(file)),
    getLevel: () => session?.level ?? 0,
  };
}
