/**
 * @vedika-io/react — React SDK for Vedika Intelligence API
 *
 * Provides hooks, context provider, and utilities for building
 * React applications with astrology, tarot, numerology, and 20+ spiritual domains.
 *
 * @packageDocumentation
 */

// Provider & client access
export { VedikaProvider, useVedikaClient } from './provider';

// Astrology hooks
export {
  useBirthChart,
  useDasha,
  useDosha,
  useYoga,
  usePanchang,
  useMuhurta,
  useTransit,
  useCompatibility,
  useHoroscope,
  usePrediction,
} from './hooks/useAstrology';

// AI query hooks
export { useAskVedika, useAskVedikaStream, useVoice } from './hooks/useQuery';

// The answer stream without React (React Native stores, tests)
export { createAskStreamController } from './askStream';
export type { AskStreamClient, AskStreamController, AskStreamSnapshot } from './askStream';

// Live voice call (web): a hook, a ready component and the same without React
export { useVoiceCall } from './useVoiceCall';
export type { UseVoiceCall } from './useVoiceCall';
export { VoiceCall } from './VoiceCallView';
export type { VoiceCallProps, VoiceCallLabels } from './VoiceCallView';
export { createVoiceCallController, loadVoiceCallClient, VOICE_CALL_CLIENT_URL } from './voiceCall';
export type {
  VoiceCallController,
  VoiceCallOptions,
  VoiceCallSnapshot,
  VoiceCallState,
  VoiceCallEndReason,
  VoiceCallError,
  VoiceCallLinkInput,
  VoiceCallClient,
  VoiceCallSession,
  VoiceCallWords,
  VoiceCaption,
  VoiceCallTurn,
  VoiceCallShown,
} from './voiceCall';

// Palm reading
export { usePalmReading } from './hooks/usePalmReading';

// Tarot hooks
export { useTarotReading, useCardOfTheDay, useTarotSpreads } from './hooks/useTarot';

// Chinese astrology hooks
export { useChineseZodiac, useBaZi, useFengShui } from './hooks/useChinese';

// I Ching hooks
export { useHexagram, useIChingDaily } from './hooks/useIChing';

// Numerology hooks
export { useNumerologyReport, useLifePath, useExpression } from './hooks/useNumerology';

// Matrimony hooks
export { useGunaMilan, useDoshaCancellation, useUnifiedMatch } from './hooks/useMatrimony';

// Human Design hooks
export { useBodyGraph, useHDType, useHDStrategy } from './hooks/useHumanDesign';

// Crystal hooks
export { useCrystalByZodiac, useCrystalByChakra, useCrystalCatalog } from './hooks/useCrystals';

// Spiritual hooks
export { useMantra, useDeity, usePastLife } from './hooks/useSpiritual';

// Health hooks
export { useHealthVulnerabilities, useAyurvedicType } from './hooks/useHealth';

// Career hooks
export { useSuitableCareers, useCareerTiming } from './hooks/useCareer';

// Daily hooks
export { useDailyBundle, useDailyHoroscope } from './hooks/useDaily';

// Room scan (WebView bridge, controller and hook)
export { useRoomScan } from './useRoomScan';
export type { UseRoomScan, UseRoomScanOptions } from './useRoomScan';
export {
  createRoomScanController,
  parseRoomScanMessage,
  resolveMergeScript,
  rejectMergeScript,
  ROOM_SCAN_BRIDGE_SCHEMA,
} from './roomScan';
export type {
  RoomScanController,
  RoomScanControllerOptions,
  RoomScanSnapshot,
  RoomScanPhase,
  RoomScanMessage,
  RoomScanCapture,
  RoomScanApiClient,
} from './roomScan';

// Version
export { VERSION } from './version';
