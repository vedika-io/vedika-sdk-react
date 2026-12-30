# @vedika-io/react

Keep the real Vedika API key on your server. `VedikaProvider` uses the credential-bearing JavaScript SDK, which accepts only `https://api.vedika.io` and loopback HTTP. It does not support a custom HTTPS proxy origin. Never pass a live key to browser code.

For a deployed browser app, call your own authenticated app endpoint with `fetch`. Your server uses `VedikaClient` at its official default origin and adds the real key there. Authenticate the app session and allow only the API operations your app needs. The provider hooks below are suitable for a local loopback proxy with a public placeholder; they do not supply a production browser proxy transport.

```ts
// Browser: the app endpoint is supplied by your own server.
const response = await fetch("/api/vastu/assessment", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "same-origin",
  body: JSON.stringify(assessment),
});
if (!response.ok) throw new Error("Assessment request failed");
const result = await response.json();
```


React SDK for the [Vedika Intelligence API](https://vedika.io) -- hooks, provider, and utilities for astrology, tarot, numerology, and 20+ spiritual domains.

## Installation

```bash
npm install @vedika-io/react @vedika-io/sdk
```

Requires `@vedika-io/sdk` 4.0.1 or newer.

## Local Development

Run an authenticated loopback proxy at `http://localhost:8080`. It must discard the public placeholder headers and attach the real key on the server. Then use the provider hooks:

```tsx
import { VedikaProvider, useAskVedika, useBirthChart } from '@vedika-io/react';

function App() {
  return (
    <VedikaProvider apiKey="public-proxy-placeholder" baseUrl="http://localhost:8080">
      <AstrologyChat />
    </VedikaProvider>
  );
}

function AstrologyChat() {
  const { data, loading, error, ask } = useAskVedika();

  const handleAsk = () => {
    ask({
      question: 'What are my career prospects this year?',
      birthDetails: {
        datetime: '1990-06-15T14:30:00+05:30',
        latitude: 28.6139,
        longitude: 77.2090,
        timezone: '+05:30',
      },
    });
  };

  return (
    <div>
      <button onClick={handleAsk} disabled={loading}>
        Ask Vedika
      </button>
      {loading && <p>Thinking...</p>}
      {error && <p>Error: {error.message}</p>}
      {data && <p>{data.answer}</p>}
    </div>
  );
}
```

## Provider Options

```tsx
<VedikaProvider
  apiKey="public-proxy-placeholder" // Public proxy marker
  baseUrl="http://localhost:8080" // Local authenticated development proxy
  // language="hi"           // Optional default response language. Leave it out and the answer comes in the question's own language.
  timeout={120000}           // Optional -- request timeout in ms
>
  {children}
</VedikaProvider>
```

## Available Hooks

Every hook returns `{ data, loading, error, reset }` and one action: `fetch`, `ask`, `draw`, `cast`, `send`, or `read` on `usePalmReading`.

### AI Query

| Hook | Description |
|------|-------------|
| `useAskVedika()` | Natural language astrology question |
| `useAskVedikaStream()` | Streaming answer with `askUser`, `reply` and a real `abort` |
| `usePalmReading()` | Palm reading from one photo, or both hands |
| `useVoice()` | Voice query (audio in, audio/text out) |

### Vedic Astrology

| Hook | Description |
|------|-------------|
| `useBirthChart()` | Generate a complete birth chart (Kundali) |
| `useDasha()` | Vimshottari Dasha planetary periods |
| `useDosha()` | Dosha analysis (Kaal Sarp, Mangal, Sade Sati) |
| `useYoga()` | Detect 300+ astrological yogas |
| `usePanchang()` | Hindu calendar data for any date |
| `useMuhurta()` | Find auspicious times for events |
| `useTransit()` | Planetary transit analysis |
| `useCompatibility()` | Ashtakoota marriage compatibility; `person1` is the groom, `person2` the bride |
| `useHoroscope()` | Daily/weekly/monthly horoscope |
| `usePrediction()` | Predictions (daily to yearly) |

### Tarot

| Hook | Description |
|------|-------------|
| `useTarotReading()` | Draw a tarot spread |
| `useCardOfTheDay()` | Daily tarot card |
| `useTarotSpreads()` | List available spreads |

### Chinese Astrology

| Hook | Description |
|------|-------------|
| `useChineseZodiac()` | Chinese zodiac animal by year |
| `useBaZi()` | Four Pillars of Destiny chart |
| `useFengShui()` | Kua number and directions |

### I Ching

| Hook | Description |
|------|-------------|
| `useHexagram()` | Cast a hexagram with question |
| `useIChingDaily()` | Daily hexagram |

### Numerology

| Hook | Description |
|------|-------------|
| `useNumerologyReport()` | Full 37-calculation report |
| `useLifePath()` | Life path number |
| `useExpression()` | Expression/destiny number |

### Matrimony

| Hook | Description |
|------|-------------|
| `useGunaMilan()` | 36-point Ashtakoota matching |
| `useDoshaCancellation()` | Dosha cancellation check |
| `useUnifiedMatch()` | Combined Vedic + KP matching |

### Human Design

| Hook | Description |
|------|-------------|
| `useBodyGraph()` | Full body graph chart |
| `useHDType()` | Type, strategy, and authority |
| `useHDStrategy()` | Alias for useHDType |

### Crystals

| Hook | Description |
|------|-------------|
| `useCrystalByZodiac()` | Crystals for a zodiac sign |
| `useCrystalByChakra()` | Crystals for a chakra |
| `useCrystalCatalog()` | Full crystal catalog |

### Spiritual

| Hook | Description |
|------|-------------|
| `useMantra()` | Personalized mantra recommendation |
| `useDeity()` | Recommended deity for worship |
| `usePastLife()` | Past life karmic indicators |

### Health

| Hook | Description |
|------|-------------|
| `useHealthVulnerabilities()` | Health analysis from chart |
| `useAyurvedicType()` | Ayurvedic constitution type |

### Career

| Hook | Description |
|------|-------------|
| `useSuitableCareers()` | Best career fields from chart |
| `useCareerTiming()` | Auspicious periods for career moves |

### Daily

| Hook | Description |
|------|-------------|
| `useDailyBundle()` | All-in-one daily insights |
| `useDailyHoroscope()` | Daily horoscope by sign |

## Room scan

`useRoomScan` drives a room scan that runs in a WebView page and uploads the finished capture to `POST /v2/astrology/vastu/ar/room-capture`. Use it inside `VedikaProvider`.

```tsx
import { useRoomScan } from '@vedika-io/react';

function ScanScreen() {
  const scan = useRoomScan();
  // scan.snapshot.phase: idle | scanning | captured | uploading | uploaded | cancelled | unsupported | failed
  return (
    <WebView ref={scan.webViewRef} source={{ uri: scanPageUrl }} onMessage={scan.onMessage} />
    // then: await scan.upload();
  );
}
```

`scanPageUrl` is the URL of the room-scan page your WebView loads. A scan the user closes before a capture exists is `cancelled`, a platform that cannot scan is `unsupported`, and every `upload()` retry of one capture reuses one idempotency key.

`useRoomScan` uploads with the provider's client, so the key rule at the top of this page applies. In a deployed app, call `createRoomScanController({ client, inject })` with your own `client`, an object with one method, `vastuOperation(operation, params, { idempotencyKey })`, that calls your server. `parseRoomScanMessage`, `resolveMergeScript` and `rejectMergeScript` are the message helpers the controller uses.

## Live voice call

A person talks to Vedika on your web page. You need two things: a route on your server that makes a call link, and the component. Your API key stays on the server, and no `VedikaProvider` is needed.

The server route calls `POST /api/v1/voice/call` ([request and response](https://vedika.io/developers/voice/call-link.html)) and hands the reply to your page. With `@vedika-io/sdk` 4.0.1 or newer:

```ts
import { VedikaClient } from '@vedika-io/sdk';

const vedika = new VedikaClient({ apiKey: process.env.VEDIKA_API_KEY! });

app.post('/call-link', requireYourSignIn, async (_req, res) => {
  res.json(await vedika.createVoiceCall({ tier: 'vedika-voice-turbo', ttlSeconds: 900 }));
});
```

Voice calls are part of the Business, Enterprise and Flagship plans. `ttlSeconds` is how long the link works and so the longest the call can last: 60 to 3600, 1800 when left out. One API key holds three calls at once. A call that ends gives its place back at once; a link nobody used counts until its time is over, so ask for one only when the person presses start, as above.

The page:

```tsx
import { VoiceCall } from '@vedika-io/react';

async function getLink() {
  const res = await fetch('/call-link', { method: 'POST' });
  if (!res.ok) throw new Error('no call link');
  return res.json();
}

export default function Call() {
  return <VoiceCall getLink={getLink} className="voice-call" />;
}
```

`<VoiceCall>` has a start and end button, mute, a box to type a question in, a photo picker, the state of the call, live captions, charts and errors. It comes without styles. `labels` replaces its words, for another language or your agent's name; `labels.errors` does the same for an error, by its `code`.

For your own layout use the hook:

```tsx
const call = useVoiceCall({ getLink });

call.start();            // from a click or a tap
call.stop();
call.mute();             // and call.unmute(); call.muted
await call.sendText('What does today look like?');  // typed, answered aloud
await call.sendPhoto(file);                         // goes with the next question
call.getLevel();         // 0 to 1, how loud the call is now; read it each frame to draw the sound

call.state;     // 'ready' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended'
call.connected; // true once mute, typing and photos work
call.captions;  // [{ id, who: 'caller' | 'vedika', text, final }]
call.turns;     // finished questions and answers
call.shown;     // charts and cards the AI drew, see below
call.ending;    // true in the last minute of the link's time
call.endReason; // why it ended
call.error;     // { code, message } in plain words, or null
```

The AI can draw a birth chart beside its answer. Ask for it on the call link, with `show: ['chart']` in `createVoiceCall` (`@vedika-io/sdk` 4.4.0 or newer). `<VoiceCall>` puts each chart on the page; with the hook, `call.shown` holds `{ id, kind: 'chart', chart }`, where `chart.dataUrl` is the picture and `chart.alt` says it in words. `show: ['chart', 'card']` also sends the numbers of a calculation as `{ id, kind: 'card', card }`, for a card of your own design. `onShown` tells your page about each one as it comes.

The call ends when the component goes away. It needs a browser, on `https` or `localhost`; it is not for React Native. In Next.js use it in a client component.

The call itself is done by `https://vedika.io/js/vedika-call.js`, which is loaded when a call starts ([reference](https://vedika.io/developers/voice/call-client.html)). If your site sends a `Content-Security-Policy`, allow scripts from `https://vedika.io` and a secure websocket to the host of the call link's `url`.

## Accessing the Client Directly

For advanced use cases, access the underlying `VedikaClient`:

```tsx
import { useVedikaClient } from '@vedika-io/react';

const birthDetails = { datetime: '1990-06-15T14:30:00+05:30', latitude: 28.6139, longitude: 77.2090, timezone: '+05:30' };

function Advanced() {
  const client = useVedikaClient();
  // Use any method from @vedika-io/sdk directly
  const drawNavamsa = async () => {
    const result = await client.getNavamsa(birthDetails);
    console.log(result);
  };
  return <button onClick={drawNavamsa}>Navamsa</button>;
}
```

## Streaming Example

```tsx
import { useAskVedikaStream } from '@vedika-io/react';

function StreamingChat() {
  const { data, loading, stream, abort } = useAskVedikaStream();

  return (
    <div>
      <button onClick={() => stream({
        question: 'What are my career prospects this year?',
        birthDetails: { datetime: '1990-06-15T14:30:00+05:30', latitude: 28.6139, longitude: 77.2090, timezone: '+05:30' },
      })}>
        Stream Response
      </button>
      <button onClick={abort}>Stop</button>
      <div>{data}</div>
    </div>
  );
}
```

## Files, charts and your own tools

These need `@vedika-io/sdk` 4.4.0 or newer. Both ask hooks take them on the question.

```tsx
const { data, charts, cards, files, toolCalls, stream } = useAskVedikaStream();

const question = {
  question: 'What did this reading say about my career, and does my chart agree?',
  birthDetails,
  attachments: [{ title: 'reading-2024.pdf', mediaType: 'application/pdf' as const, data: reading }],
  show: ['chart' as const, 'card' as const], // what your app can show
};
await stream({
  ...question,
  tools: [{
    name: 'saved_dates',
    description: 'The dates this person saved in the app.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {} },
  }],
});
```

`toolChoice` says which tool may or must be called, such as `{ type: 'auto' }`. A tool can carry other keys, such as
`strict`, and a tool type of the model API that your app runs needs no schema:
`{ type: 'bash_20250124', name: 'bash' }`. The model API's `computer_toolset_20260801` and `browser_toolset_20260801` take no name (`{ type: 'computer_toolset_20260801' }`), their calls carry `toolsetName`, and a tool type can start `bash_`, `text_editor_`, `computer_`, `browser_`, `memory_` or `wait_`. A PDF can also go by link:
`{ type: 'document' as const, title: 'reading.pdf', source: { type: 'url' as const, url: 'https://...' } }`.

To make a repeat of the same request safe, pass your own key as the second argument: `ask(question, { idempotencyKey })`,
`stream(question, { idempotencyKey })` or `reply(pick, { idempotencyKey })`.

`charts`, `cards` and `files` fill as the answer arrives, as do `webSearch` (with `webSearch: true`), `answerLimited`,
`askUser` and, with `thinkingSummary: true` on a stream, `thinkingSummary`. `useAskVedika()` gives them in `data`
once the answer is whole (there the tool calls are `data.toolTurnId` and `data.toolUses`); the reasoning note comes on
a stream only.
A file the model wrote with code, such as a CSV, is in `files` whatever `show` says; name a skill for a document, with
`container: { skills: [{ skill_id: 'pdf' }] }` on the question. Each file has an `id`: fetch it with `downloadFile(file.id)`
of `@vedika-io/sdk` 4.4.0 or newer, on your server or through `useVedikaClient()`. A tool's input as it is written is on `client.streamQuestion()` as `tool_use_delta` events.

When the answer needs one of your tools, the turn stops and `toolCalls` holds the calls. Run them, then send the same
question again with the results (the first request's tools stay in force):

```tsx
if (toolCalls) {
  await stream({
    ...question,
    toolTurnId: toolCalls.toolTurnId,
    toolResults: toolCalls.toolUses.map((call) => ({ toolUseId: call.id, content: savedDates(call.input) })),
  });
}
```

Files are a PDF or plain text. A PDF may have at most 600 pages and no password, and everything sent must fit in
1,000,000 tokens; we add no limit beyond the 25 MB request body. A Pro
Ultra question takes up to 600 photos, 10 MB each as base64; photos and files sent as data share the 25 MB body. Tool names are 1 to 128 letters, digits, `_` or `-`,
and a tool's input schema can be any schema the model API takes. A tool call's input is what the model wrote: check
it before you use it. Every new request gets a new answer; only a repeat of the same
request with the same `Idempotency-Key` within 6 hours returns the same answer, free. The max tokens setting goes up
to 128,000 there and covers thinking and the written answer together, so leave room for both. Both are
billed as output.

## Memory for each of your users

Send your own id for the end user as `memoryUserId`. With memory across chats on for the key
(dashboard, AI defaults), the next chat can use what was saved for that id. To read, replace or delete what is saved,
call the client from your server: `getMemory()`, `replaceMemory()` and `deleteMemory()`.

## Error Handling

All hooks catch errors automatically. Errors from the API are typed:

```tsx
import { useAskVedika } from '@vedika-io/react';

function MyComponent() {
  const { error } = useAskVedika();

  if (error) {
    // error.message contains the API error description
    // Check error type: AuthenticationError, RateLimitError,
    // InsufficientCreditsError, ValidationError, etc.
  }
}
```

The hooks use the SDK's retry rules: a 402 (insufficient balance) and a 401 are never retried, a daily-limit 429 is never retried, and a billed POST is not repeated unless the API accepts an idempotency key for it. With `@vedika-io/sdk` 3.1.2 or newer the error also carries the API `code`, and `InsufficientCreditsError` carries `required`, `available` and `deficit`.

## TypeScript

Full TypeScript support. All types are re-exported from `@vedika-io/sdk`:

```tsx
import type { BirthDetails, QuestionResponse, TarotReading } from '@vedika-io/sdk';
```

## Links

- [API Documentation](https://vedika.io/docs)
- [Dashboard](https://vedika.io/dashboard.html)
- [JavaScript SDK](https://www.npmjs.com/package/@vedika-io/sdk)
- [API Status](https://vedika.io/status)

## License

MIT
