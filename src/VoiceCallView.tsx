import { useState, type FormEvent } from 'react';
import { useVoiceCall } from './useVoiceCall';
import type { VoiceCallEndReason, VoiceCallOptions, VoiceCallState, VoiceCaption } from './voiceCall';

/** Every word the component shows. Give your own to use another language or your agent's name. */
export interface VoiceCallLabels {
  start: string;
  stop: string;
  mute: string;
  unmute: string;
  type: string;
  send: string;
  photo: string;
  captions: string;
  who: Record<VoiceCaption['who'], string>;
  state: Record<VoiceCallState, string>;
  /** Shown in the last minute of the call link's time. */
  ending: string;
  ended: Record<VoiceCallEndReason, string>;
  /** Your words for an error, by its `code`. A code you leave out keeps the English words. */
  errors: Record<string, string>;
}

export interface VoiceCallProps extends VoiceCallOptions {
  labels?: Partial<VoiceCallLabels>;
  className?: string;
}

const LABELS: VoiceCallLabels = {
  start: 'Start call',
  stop: 'End call',
  mute: 'Mute',
  unmute: 'Unmute',
  type: 'Type a question',
  send: 'Send',
  photo: 'Send a photo',
  captions: 'Captions',
  who: { caller: 'You', vedika: 'Vedika' },
  state: {
    ready: 'Ready',
    connecting: 'Connecting',
    listening: 'Listening',
    thinking: 'Thinking',
    speaking: 'Speaking',
    ended: 'Call ended',
  },
  ending: 'This call ends in about a minute',
  ended: {
    'hung-up': 'Call ended',
    idle: 'Call ended after a long silence',
    'link-expired': 'Call ended: its time was over',
    refused: 'Call ended: it cannot be continued right now',
    failed: 'The call was lost',
  },
  errors: {},
};

/**
 * A ready voice call: start and end, mute, a box to type in, a photo picker, the state, live captions, charts and errors.
 * It has no styles of its own; style it through `className`. For another layout use `useVoiceCall`.
 *
 * @example
 * ```tsx
 * <VoiceCall getLink={() => fetch('/call-link', { method: 'POST' }).then((res) => res.json())} />
 * ```
 */
export function VoiceCall({ labels, className, ...options }: VoiceCallProps) {
  const call = useVoiceCall(options);
  const text = { ...LABELS, ...labels };
  const [draft, setDraft] = useState('');

  async function send(event: FormEvent) {
    event.preventDefault();
    const typed = draft;
    if (!typed.trim()) return;
    setDraft('');
    // Words that did not go stay in the box, unless the caller has already typed new ones.
    if (!(await call.sendText(typed))) setDraft((now) => now || typed);
  }

  return (
    <div className={className} data-vedika-voice-state={call.state}>
      <button type="button" data-action="call" onClick={() => void (call.active ? call.stop() : call.start())}>
        {call.active ? text.stop : text.start}
      </button>
      {call.connected && (
        <button type="button" data-action="mute" aria-pressed={call.muted} onClick={() => void (call.muted ? call.unmute() : call.mute())}>
          {call.muted ? text.unmute : text.mute}
        </button>
      )}
      <p role="status">{call.state === 'ended' && call.endReason ? text.ended[call.endReason] : text.state[call.state]}</p>
      {call.ending && <p role="status">{text.ending}</p>}
      {call.error && <p role="alert">{text.errors[call.error.code] ?? call.error.message}</p>}
      <ul aria-label={text.captions}>
        {call.captions.map((caption) => (
          <li key={caption.id} data-who={caption.who}>
            <strong>{text.who[caption.who]}</strong> <span dir="auto">{caption.text}</span>
          </li>
        ))}
      </ul>
      {call.shown.map((shown, index) => shown.kind === 'chart' && (
        <figure key={index} data-kind="chart">
          <img src={shown.chart.dataUrl} alt={shown.chart.alt} />
          <figcaption dir="auto">{shown.chart.title}</figcaption>
        </figure>
      ))}
      {call.connected && (
        <form onSubmit={(event) => void send(event)}>
          <input aria-label={text.type} placeholder={text.type} dir="auto" maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button type="submit">{text.send}</button>
        </form>
      )}
      {call.connected && (
        <label>
          {text.photo}{' '}
          <input
            type="file"
            data-action="photo"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ''; // the same photo can be picked again
              if (file) void call.sendPhoto(file);
            }}
          />
        </label>
      )}
    </div>
  );
}
