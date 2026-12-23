import { useState, useCallback } from 'react';
import { useVedikaClient } from '../provider';
import type { PalmReadRequest, PalmReading } from '@vedika-io/sdk';

/**
 * Read one palm photo, or both hands from two photos. The photo is not stored;
 * ask the person for permission before you send it. A photo that is not a palm
 * or is too unclear gives an error and is not charged.
 *
 * @example
 * ```tsx
 * const { data, loading, error, read } = usePalmReading();
 * await read({ image: { base64: photo.base64 }, hand: 'right', language: 'hinglish' });
 * ```
 */
export function usePalmReading() {
  const client = useVedikaClient();
  const [data, setData] = useState<PalmReading | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const read = useCallback(
    async (request: PalmReadRequest): Promise<PalmReading | null> => {
      setLoading(true);
      setError(null);
      try {
        const result = await client.palmistry.read(request);
        setData(result);
        return result;
      } catch (cause) {
        setError(cause instanceof Error ? cause : new Error(String(cause)));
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

  return { data, loading, error, read, reset };
}
