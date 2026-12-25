import React, { createContext, useContext, useMemo } from 'react';
import { VedikaClient } from '@vedika-io/sdk';

interface VedikaContextValue {
  client: VedikaClient;
}

const VedikaContext = createContext<VedikaContextValue | null>(null);

interface VedikaProviderProps {
  /** Public placeholder when used in browsers through your authenticated server proxy. */
  apiKey: string;
  /** API base URL (defaults to https://api.vedika.io) */
  baseUrl?: string;
  /** Default language for responses. Leave it out and the answer comes in the question's own language. */
  language?: string;
  /** Request timeout in milliseconds (defaults to 120000) */
  timeout?: number;
  children: React.ReactNode;
}

/**
 * Provides a VedikaClient instance to all descendant components.
 *
 * @example
 * ```tsx
 * import { VedikaProvider } from '@vedika-io/react';
 *
 * function App() {
 *   return (
 *     <VedikaProvider apiKey="public-proxy-placeholder" baseUrl="https://app.example.com">
 *       <YourApp />
 *     </VedikaProvider>
 *   );
 * }
 * ```
 */
export function VedikaProvider({ apiKey, baseUrl, language, timeout, children }: VedikaProviderProps) {
  const client = useMemo(
    () => new VedikaClient({ apiKey, baseUrl, language, timeout }),
    [apiKey, baseUrl, language, timeout]
  );

  return <VedikaContext.Provider value={{ client }}>{children}</VedikaContext.Provider>;
}

/**
 * Access the VedikaClient instance from context.
 * Must be used within a <VedikaProvider>.
 */
export function useVedikaClient(): VedikaClient {
  const ctx = useContext(VedikaContext);
  if (!ctx) {
    throw new Error('useVedikaClient must be used within a <VedikaProvider>');
  }
  return ctx.client;
}
