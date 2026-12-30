import { useEffect, useRef, useState } from 'react';
import { createVoiceCallController, type VoiceCallController, type VoiceCallOptions, type VoiceCallSnapshot } from './voiceCall';

export interface UseVoiceCall extends VoiceCallSnapshot {
  /** `true` from the start of a call until it ends. */
  active: boolean;
  start: VoiceCallController['start'];
  stop: VoiceCallController['stop'];
  mute: VoiceCallController['mute'];
  unmute: VoiceCallController['unmute'];
  sendText: VoiceCallController['sendText'];
  sendPhoto: VoiceCallController['sendPhoto'];
  getLevel: VoiceCallController['getLevel'];
}

/**
 * A live voice call in a React web page. It needs no `VedikaProvider` and no API key in the browser:
 * `getLink` asks your own server for a call link. The call is ended when the component goes away.
 *
 * @example
 * ```tsx
 * const call = useVoiceCall({
 *   getLink: () => fetch('/call-link', { method: 'POST' }).then((res) => {
 *     if (!res.ok) throw new Error('no call link');
 *     return res.json();
 *   }),
 * });
 * // <button onClick={call.active ? call.stop : call.start}>...</button>
 * // call.state, call.captions, call.turns, call.shown, call.error?.message
 * ```
 */
export function useVoiceCall(options: VoiceCallOptions): UseVoiceCall {
  // The newest functions of the page are used, so they need not be memoised.
  const latest = useRef(options);
  latest.current = options;
  const [controller] = useState(() => createVoiceCallController({
    getLink: () => latest.current.getLink(),
    loadClient: latest.current.loadClient && (() => latest.current.loadClient!()),
    onTurn: (turn) => latest.current.onTurn?.(turn),
    onShown: (shown) => latest.current.onShown?.(shown),
    onEnding: (left) => latest.current.onEnding?.(left),
    onEnd: (end) => latest.current.onEnd?.(end),
  }));
  const [snapshot, setSnapshot] = useState<VoiceCallSnapshot>(controller.snapshot);
  useEffect(() => {
    setSnapshot(controller.snapshot());
    const unsubscribe = controller.subscribe(() => setSnapshot(controller.snapshot()));
    return () => {
      unsubscribe();
      void controller.stop();
    };
  }, [controller]);
  return {
    ...snapshot,
    active: snapshot.state !== 'ready' && snapshot.state !== 'ended',
    start: controller.start,
    stop: controller.stop,
    mute: controller.mute,
    unmute: controller.unmute,
    sendText: controller.sendText,
    sendPhoto: controller.sendPhoto,
    getLevel: controller.getLevel,
  };
}
