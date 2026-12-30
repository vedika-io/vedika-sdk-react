// The voice call hook and component of the built package, with a browser client that does what a test
// tells it to. No network, no microphone. Run after `npm run build`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const built = require('../dist/index.js');
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const QUESTIONS = {
  en: ['When will I get a job?', 'Your work gets steadier after March.'],
  hinglish: ['meri job kb lgegi', 'March ke baad kaam theek hoga.'],
  hi: ['मेरी नौकरी कब लगेगी?', 'मार्च के बाद काम में स्थिरता आएगी।'],
  ta: ['எனக்கு எப்போது வேலை கிடைக்கும்?', 'மார்ச் மாதத்திற்குப் பிறகு வேலை சீராகும்.'],
};
const LINK = { url: 'wss://call.test', token: 't' };
const failing = (code) => async () => {
  throw Object.assign(new Error('internal words'), code ? { code } : {});
};

/** A browser client that keeps what was asked of it. `join` delays or fails the joining. */
function fake({ join = async () => {}, sendText = async () => {}, muting = async () => {} } = {}) {
  const told = { starts: [], ends: 0, sent: [], photos: [] };
  let hooks;
  let muted = false;
  const session = {
    get muted() { return muted; },
    mute: async () => {
      await muting();
      muted = true;
    },
    unmute: async () => { muted = false; },
    sendText: async (text) => {
      await sendText(text);
      told.sent.push(text);
      hooks.onWords({ who: 'caller', text, final: true });
    },
    sendPhoto: async (file) => { told.photos.push(file); },
    end: async () => {
      told.ends += 1;
      if (told.ends > 1) return;
      hooks.onState('ended');
      hooks.onEnd({ reason: 'hung-up' });
    },
  };
  const client = {
    startCall: async (options) => {
      hooks = options;
      told.starts.push({ url: options.url, token: options.token });
      options.onState('connecting');
      await join();
      return session;
    },
  };
  return { loadClient: async () => client, told, hooks: () => hooks };
}

const controllerFor = (client, extra = {}) =>
  built.createVoiceCallController({ getLink: async () => LINK, loadClient: client.loadClient, ...extra });

for (const [language, [question, answer]] of Object.entries(QUESTIONS)) {
  test(`a call shows its state, captions and finished turns: ${language}`, async () => {
    const client = fake();
    const ends = [];
    const call = controllerFor(client, { onEnd: (end) => ends.push(end) });
    await call.start();
    assert.deepEqual(client.told.starts, [LINK]);
    assert.equal(call.snapshot().connected, true);
    const hooks = client.hooks();

    hooks.onState('listening');
    hooks.onWords({ who: 'caller', text: question.slice(0, 4), final: false });
    hooks.onWords({ who: 'caller', text: question, final: true });
    hooks.onWords({ who: 'vedika', text: answer.slice(0, 5), final: false });
    hooks.onWords({ who: 'vedika', text: answer, final: true });
    const turn = { id: 'a', question, language, answer, interrupted: false, timings: {} };
    hooks.onTurn(turn);

    assert.equal(call.snapshot().state, 'listening');
    assert.deepEqual(call.snapshot().captions, [
      { id: 1, who: 'caller', text: question, final: true },
      { id: 2, who: 'vedika', text: answer, final: true },
    ]);
    assert.deepEqual(call.snapshot().turns, [turn]);

    await call.stop();
    assert.equal(call.snapshot().state, 'ended');
    assert.equal(call.snapshot().connected, false);
    assert.deepEqual(ends, [{ reason: 'hung-up' }]);
  });

  test(`a typed question is sent and has its own caption: ${language}`, async () => {
    const client = fake();
    const call = controllerFor(client);
    assert.equal(await call.sendText(question), false); // no call yet
    await call.start();
    client.hooks().onWords({ who: 'caller', text: 'hm', final: false });
    assert.equal(await call.sendText('   '), false);
    assert.equal(await call.sendText(question), true);
    assert.deepEqual(client.told.sent, [question]);
    assert.deepEqual(call.snapshot().captions.map((c) => [c.text, c.final]), [['hm', true], [question, true]]);
  });
}

const CHART = { type: 'natal', title: 'जन्म कुंडली', alt: 'Moon in Scorpio', mimeType: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' };
const DRAWN = [
  { id: 'a', kind: 'chart', chart: CHART },
  { id: 'a', kind: 'card', card: { tool: 'birth_chart', data: { moon: 'Scorpio' } } },
];

test('what the AI drew is kept in order, told to the page and gone with the next call', async () => {
  const client = fake();
  const told = [];
  const call = controllerFor(client, { onShown: (shown) => told.push(shown) });
  await call.start();
  const first = client.hooks();
  DRAWN.forEach((shown) => first.onShown(shown));
  assert.deepEqual(call.snapshot().shown, DRAWN);
  assert.deepEqual(told, DRAWN);

  await call.stop();
  assert.deepEqual(call.snapshot().shown, DRAWN); // still there to read after the call
  await call.start();
  assert.deepEqual(call.snapshot().shown, []);
  first.onShown(DRAWN[0]); // the call before this one says nothing more
  assert.deepEqual(call.snapshot().shown, []);
});

test('the last minute of a call is told once to the page and is over with the call', async () => {
  const client = fake();
  const told = [];
  const call = controllerFor(client, { onEnding: (left) => told.push(left) });
  await call.start();
  assert.equal(call.snapshot().ending, false);
  const first = client.hooks();
  first.onEnding({ seconds: 60 });
  assert.equal(call.snapshot().ending, true);
  assert.deepEqual(told, [{ seconds: 60 }]);

  await call.stop();
  assert.equal(call.snapshot().ending, false);
  await call.start();
  first.onEnding({ seconds: 60 }); // the call before this one says nothing more
  assert.equal(call.snapshot().ending, false);
});

test('mute, unmute and a photo reach the call', async () => {
  const client = fake();
  const call = controllerFor(client);
  await call.start();
  await call.mute();
  assert.equal(call.snapshot().muted, true);
  await call.unmute();
  assert.equal(call.snapshot().muted, false);
  assert.equal(await call.sendPhoto('photo'), true);
  assert.deepEqual(client.told.photos, ['photo']);
});

test('a call that cannot start says why in plain words and can be tried again', async () => {
  const cases = [
    [{ loadClient: failing() }, 'VOICE_CLIENT_LOAD_FAILED'],
    [{ getLink: failing() }, 'CALL_LINK_FAILED'],
    [{ getLink: async () => ({}) }, 'CALL_LINK_FAILED'],
    [{ getLink: failing('VOICE_CALL_LIMIT') }, 'VOICE_CALL_LIMIT'],
    [{ loadClient: fake({ join: failing('MICROPHONE_BLOCKED') }).loadClient }, 'MICROPHONE_BLOCKED'],
    [{ loadClient: fake({ join: failing('CALL_LINK_EXPIRED') }).loadClient }, 'CALL_LINK_EXPIRED'],
    [{ loadClient: fake({ join: failing() }).loadClient }, 'CALL_CONNECT_FAILED'],
  ];
  for (const [options, code] of cases) {
    const call = controllerFor(fake(), options);
    await call.start();
    const { state, error } = call.snapshot();
    assert.equal(state, 'ready', code);
    assert.equal(error.code, code);
    assert.ok(error.message.length > 10, code);
    assert.doesNotMatch(error.message, /internal words/);
    await call.start();
    assert.equal(call.snapshot().error.code, code);
  }
});

test('a turn that fails keeps the call going and clears on the next question', async () => {
  const client = fake({ sendText: failing('VOICE_TEXT_TOO_LONG') });
  const call = controllerFor(client);
  await call.start();
  client.hooks().onError({ code: 'VOICE_WALLET_EMPTY', message: 'Please try later.', turnId: 'a' });
  assert.deepEqual(call.snapshot().error, { code: 'VOICE_WALLET_EMPTY', message: 'Please try later.', turnId: 'a' });
  assert.equal(call.snapshot().connected, true);
  client.hooks().onState('thinking');
  assert.equal(call.snapshot().error, null);
  assert.equal(await call.sendText('long'), false);
  assert.equal(call.snapshot().error.code, 'VOICE_TEXT_TOO_LONG');
});

test('the call ending on its own says why', async () => {
  const client = fake();
  const call = controllerFor(client);
  await call.start();
  client.hooks().onWords({ who: 'vedika', text: 'half', final: false });
  client.hooks().onState('ended');
  client.hooks().onEnd({ reason: 'idle' });
  assert.equal(call.snapshot().endReason, 'idle');
  assert.equal(call.snapshot().captions[0].final, true);
});

test('a call ended while it is still connecting is hung up as soon as it joins', async () => {
  let release;
  const client = fake({ join: () => new Promise((resolve) => { release = resolve; }) });
  const call = controllerFor(client);
  const starting = call.start();
  await new Promise((resolve) => setImmediate(resolve));
  await call.start(); // a second press starts nothing
  await call.stop();
  assert.equal(call.snapshot().state, 'ended');
  release();
  await starting;
  assert.equal(client.told.starts.length, 1);
  assert.equal(client.told.ends, 1);
  assert.equal(call.snapshot().state, 'ended');
  assert.equal(call.snapshot().connected, false);
});

test('a call ended before its link arrives is never joined', async () => {
  let release;
  const client = fake();
  const call = controllerFor(client, { getLink: () => new Promise((resolve) => { release = resolve; }) });
  const starting = call.start();
  await new Promise((resolve) => setImmediate(resolve));
  await call.stop();
  release(LINK);
  await starting;
  assert.deepEqual(client.told.starts, []);
});

const settle = () => act(async () => { await new Promise((resolve) => setImmediate(resolve)); });
const press = async (view, action) => {
  await act(async () => { view.root.findByProps({ 'data-action': action }).props.onClick(); });
  await settle();
};
const words = (node) => (typeof node === 'string' ? node : (node.children ?? []).map(words).join(''));
const shown = (view, props) => view.root.findAll((node) => typeof node.type === 'string' && Object.entries(props).every(([k, v]) => node.props[k] === v)).map(words);

test('the component starts, mutes, types, captions and ends a call', async () => {
  const client = fake();
  let view;
  await act(async () => {
    view = create(React.createElement(built.VoiceCall, { getLink: async () => LINK, loadClient: client.loadClient }));
  });
  assert.deepEqual(shown(view, { role: 'status' }), ['Ready']);
  assert.equal(view.root.findAllByType('form').length, 0);

  await press(view, 'call');
  await act(async () => { client.hooks().onState('listening'); });
  assert.deepEqual(shown(view, { role: 'status' }), ['Listening']);

  await press(view, 'mute');
  assert.equal(view.root.findByProps({ 'data-action': 'mute' }).props['aria-pressed'], true);
  assert.equal(words(view.root.findByProps({ 'data-action': 'mute' })), 'Unmute');

  await act(async () => { view.root.findByProps({ maxLength: 2000 }).props.onChange({ target: { value: 'मेरा करियर?' } }); });
  await act(async () => { view.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  await settle();
  assert.deepEqual(client.told.sent, ['मेरा करियर?']);
  assert.equal(view.root.findByProps({ maxLength: 2000 }).props.value, '');
  assert.deepEqual(shown(view, { 'data-who': 'caller' }), ['You मेरा करियर?']);

  const photo = { type: 'image/png', size: 10 };
  const picker = { files: [photo], value: 'chart.png' };
  await act(async () => { view.root.findByProps({ 'data-action': 'photo' }).props.onChange({ target: picker }); });
  await settle();
  assert.deepEqual(client.told.photos, [photo]);
  assert.equal(picker.value, '');

  await press(view, 'call');
  assert.equal(client.told.ends, 1);
  assert.deepEqual(shown(view, { role: 'status' }), ['Call ended']);
  await act(async () => view.unmount());
});

test('the component draws a chart with its words and leaves a card to the page', async () => {
  const client = fake();
  const told = [];
  let view;
  await act(async () => {
    view = create(React.createElement(built.VoiceCall, { getLink: async () => LINK, loadClient: client.loadClient, onShown: (shown) => told.push(shown.kind) }));
  });
  await press(view, 'call');
  await act(async () => { DRAWN.forEach((shown) => client.hooks().onShown(shown)); });
  const pictures = view.root.findAllByType('img');
  assert.deepEqual(pictures.map(({ props }) => [props.src, props.alt]), [[CHART.dataUrl, CHART.alt]]);
  assert.equal(words(view.root.findByType('figcaption')), CHART.title);
  assert.deepEqual(told, ['chart', 'card']);
  await act(async () => view.unmount());
});

test('the component says that the call is nearly over', async () => {
  const client = fake();
  let view;
  await act(async () => {
    view = create(React.createElement(built.VoiceCall, { getLink: async () => LINK, loadClient: client.loadClient }));
  });
  await press(view, 'call');
  const before = shown(view, { role: 'status' });
  await act(async () => { client.hooks().onEnding({ seconds: 60 }); });
  assert.deepEqual(shown(view, { role: 'status' }), [...before, 'This call ends in about a minute']);
  await act(async () => view.unmount());
});

test('the component shows an error, takes your words and keeps what was not sent', async () => {
  const client = fake({ sendText: failing() });
  let view;
  await act(async () => {
    view = create(React.createElement(built.VoiceCall, {
      getLink: async () => LINK,
      loadClient: client.loadClient,
      labels: { start: 'कॉल करें' },
    }));
  });
  assert.equal(words(view.root.findByProps({ 'data-action': 'call' })), 'कॉल करें');
  await press(view, 'call');
  await act(async () => { view.root.findByProps({ maxLength: 2000 }).props.onChange({ target: { value: 'hello' } }); });
  await act(async () => { view.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  await settle();
  assert.equal(view.root.findByProps({ maxLength: 2000 }).props.value, 'hello');
  assert.deepEqual(shown(view, { role: 'alert' }), ['Your message could not be sent. Please try again.']);
  await act(async () => view.unmount());
});

test('the component says an error in your words, and in English for a code you left out', async () => {
  const client = fake({ sendText: failing(), muting: failing() });
  let view;
  await act(async () => {
    view = create(React.createElement(built.VoiceCall, {
      getLink: async () => LINK,
      loadClient: client.loadClient,
      labels: { errors: { VOICE_TEXT_FAILED: 'संदेश नहीं भेजा जा सका।' } },
    }));
  });
  await press(view, 'call');
  await act(async () => { view.root.findByProps({ maxLength: 2000 }).props.onChange({ target: { value: 'hello' } }); });
  await act(async () => { view.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  await settle();
  assert.deepEqual(shown(view, { role: 'alert' }), ['संदेश नहीं भेजा जा सका।']);
  await press(view, 'mute');
  assert.deepEqual(shown(view, { role: 'alert' }), ['The microphone could not be switched. Please try again.']);
  await act(async () => view.unmount());
});

test('leaving the page ends the call', async () => {
  const client = fake();
  let view;
  await act(async () => {
    view = create(React.createElement(React.StrictMode, null,
      React.createElement(built.VoiceCall, { getLink: async () => LINK, loadClient: client.loadClient })));
  });
  await press(view, 'call');
  assert.equal(client.told.ends, 0);
  await act(async () => view.unmount());
  await settle();
  assert.equal(client.told.ends, 1);
});

test('the built package leaves the browser client to the browser and copies none of it', () => {
  for (const file of ['../dist/index.js', '../dist/index.mjs']) {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.ok(code.includes('https://vedika.io/js/vedika-call.js'), file);
    assert.match(code, /import\(\s*(?:\/\*[^*]*\*\/\s*)+address\s*\)/, file);
    assert.match(code, /webpackIgnore: true/, file);
    assert.doesNotMatch(code, /lk\.transcription|lk\.chat|setMicrophoneEnabled/, file);
  }
});
