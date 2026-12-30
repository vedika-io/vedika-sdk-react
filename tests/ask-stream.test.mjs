// The built package against the built JavaScript SDK, over the shared wire fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const built = require('../dist/index.js');
const { VedikaClient } = require('@vedika-io/sdk');
const wire = readFileSync(new URL('./fixtures/ask-user-stream.sse', import.meta.url), 'utf8');
const birthDetails = { datetime: '2000-01-01T00:00:00Z', latitude: 0, longitude: 0 };

function clientWith(reply) {
  const client = new VedikaClient({ apiKey: 'vk_test_local' });
  const sent = [];
  client.client.post = async (url, body, config) => {
    sent.push({ url, body, signal: config.signal, headers: config.headers });
    return { data: reply(config.signal), headers: {} };
  };
  return { client, sent };
}

for (const question of ['What should I look at first?', 'pehle kya dekhu btaiye, kuch smjh nhi aa rha', 'पहले क्या देखूँ?']) {
  test(`ask_user and the reply keep one conversation: ${question}`, { timeout: 10_000 }, async () => {
    const { client, sent } = clientWith(() => wire);
    const controller = built.createAskStreamController(client);
    const answer = await controller.stream({ question, birthDetails, speed: 'pro-ultra', images: ['https://example.com/k.jpg'] });
    assert.match(answer, /करियर और धन/);
    const state = controller.snapshot();
    assert.equal(state.loading, false);
    assert.equal(state.conversationId, 'conv_abc123');
    assert.equal(state.askUser.questions[0].options[1].label, 'करियर और धन');
    await controller.reply('करियर और धन');
    assert.equal(sent[1].body.question, 'करियर और धन');
    assert.equal(sent[1].body.conversationId, 'conv_abc123');
    assert.equal(sent[1].body.birthDetails, birthDetails);
    assert.equal(sent[1].body.images, undefined);
  });
}

test('a typed tool, toolChoice, a linked PDF and the caller\'s key go through the stream', { timeout: 10_000 }, async () => {
  const { client, sent } = clientWith(() => wire);
  const controller = built.createAskStreamController(client);
  const extras = {
    tools: [{ type: 'computer_20250124', name: 'computer', display_width_px: 1024 }, { type: 'computer_toolset_20260801' }],
    toolChoice: { type: 'any' },
    attachments: [{ type: 'document', title: 'r.pdf', source: { type: 'url', url: 'https://example.com/r.pdf' } }],
  };
  await controller.stream(
    { question: 'q', birthDetails, speed: 'pro-ultra', ...extras },
    { idempotencyKey: 'order-0000000000000001' },
  );
  for (const [name, value] of Object.entries(extras)) assert.deepEqual(sent[0].body[name], value);
  assert.equal(sent[0].headers['Idempotency-Key'], 'order-0000000000000001');
  await controller.reply('Career');
  assert.equal(sent[1].headers?.['Idempotency-Key'], undefined);
});

test('abort cancels the request, keeps the text and is not an error', { timeout: 10_000 }, async () => {
  const { client, sent } = clientWith((signal) => (async function* () {
    yield Buffer.from('event: clause\ndata: {"text":"Shani "}\n\n');
    // The abort can land before this line runs: check first, or this waits for ever.
    if (!signal.aborted) await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }));
    throw new Error('socket closed');
  })());
  const controller = built.createAskStreamController(client);
  const first = new Promise((resolve) => {
    const off = controller.subscribe(() => {
      if (controller.snapshot().data) { off(); resolve(); }
    });
  });
  const run = controller.stream({ question: 'q', birthDetails });
  await first;
  controller.abort();
  assert.equal(await run, 'Shani ');
  assert.equal(sent[0].signal.aborted, true);
  const state = controller.snapshot();
  assert.deepEqual([state.data, state.loading, state.error], ['Shani ', false, null]);
});

test('a server error and a cut stream are errors, not answers', { timeout: 10_000 }, async () => {
  for (const body of ['event: error\ndata: {"message":"no balance","statusCode":402}\n\n', 'event: clause\ndata: {"text":"half"}\n\n']) {
    const { client } = clientWith(() => body);
    const controller = built.createAskStreamController(client);
    assert.equal(await controller.stream({ question: 'q', birthDetails }), null);
    assert.ok(controller.snapshot().error);
    assert.equal(controller.snapshot().loading, false);
  }
});

test('a reply with nothing asked sends nothing', async () => {
  const { client, sent } = clientWith(() => wire);
  const controller = built.createAskStreamController(client);
  assert.equal(await controller.reply('Career'), null);
  assert.equal(sent.length, 0);
});

for (const [first, second, third] of [
  ['Your Moon is in Aquarius.', 'It sits in your 6th house.', 'Keep evenings for rest.'],
  ['Aapka Moon Kumbh mein hai.', 'Yeh 6th house mein baitha hai.', 'Shaam ko aaram kijiye, btaiye kb free hain?'],
  ['आपका चंद्रमा कुंभ में है।', 'यह छठे भाव में है।', 'शाम को आराम कीजिए।'],
]) {
  test(`the growing answer keeps the space between its sentences: ${first}`, { timeout: 10_000 }, async () => {
    const answer = `${first} ${second}\n\n${third}`;
    const { client } = clientWith(() => [
      ['clause', { text: first }], ['clause', { text: second }], ['clause', { text: third, gap: '\n\n' }],
      ['completed', { success: true, response: answer }],
    ].map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join(''));
    const controller = built.createAskStreamController(client);
    const shown = new Set();
    controller.subscribe(() => shown.add(controller.snapshot().data));
    assert.equal(await controller.stream({ question: 'q', birthDetails }), answer);
    assert.deepEqual([...shown], ['', first, `${first} ${second}`, answer]);
  });
}

const sse = (frames) => frames.map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`).join('');
const chart = { type: 'natal', title: 'Birth chart', alt: 'Saturn in house 10', mimeType: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,PHN2Zy8+' };
const card = { tool: 'vedika_dasha', data: { current: 'शनि' } };
const file = { format: 'file', id: 'file_1', title: 'शनि.pdf', mimeType: 'application/pdf', sizeBytes: 2048 };
const webSearch = { searches: 2, pagesRead: 1, priceUsd: 0.04, usageUncertain: false, sources: [{ url: 'https://example.com/tithi', title: 'तिथि' }] };
const toolUse = { stopReason: 'tool_use', toolTurnId: 'turn_1', toolUses: [{ id: 'call_1', name: 'saved_dates', input: { year: 2027 } }, { id: 'call_2', name: 'left_click', toolsetName: 'computer', input: {} }] };
const savedDates = { name: 'saved_dates', description: 'The dates this person saved in the app.', inputSchema: { type: 'object', additionalProperties: false, properties: {} } };
const nothingBeside = { toolCalls: null, charts: [], cards: [], files: [], answerLimited: null, webSearch: null, thinkingSummary: null };
const besideOf = (state) => Object.fromEntries(Object.keys(nothingBeside).map((key) => [key, state[key]]));

for (const [question, words] of [
  ['Which of my saved dates suits a house move?', 'Here is your chart.'],
  ['is reading me career ka kya likha h, btaiye', 'Ye rahi aapki kundli.'],
  ['मेरी कुंडली दिखाइए', 'यह रही आपकी कुंडली।'],
  ['எனது சேமித்த தேதிகளில் எது நல்லது?', 'இதோ உங்கள் ஜாதகம்.'],
]) {
  test(`files, tools and charts go out and what comes beside the words comes back: ${question}`, { timeout: 10_000 }, async () => {
    const replies = [
      sse([
        ['chart', chart], ['card', card], ['card', null], ['file', file], ['tool_use_delta', { id: 'call_1', name: 'saved_dates', partialJson: '' }], ['web_search', webSearch], ['clause', { text: words }],
        ['thinking_summary', { text: 'Lagna dekha.' }], ['answer_limited', { reason: 'length' }], ['tool_use', toolUse],
        ['completed', { success: true, response: words, conversationId: 'conv_1' }],
      ]),
      // A part that cannot be read must never cost the words.
      sse([['thinking_summary', null], ['card', null], ['clause', { text: words }], ['completed', { success: true, response: words }]]),
    ];
    const { client, sent } = clientWith(() => replies[sent.length - 1]);
    const controller = built.createAskStreamController(client);
    const query = {
      question, birthDetails, speed: 'pro-ultra', promptSystem: 'kp', responseFormat: 'json_schema',
      responseSchema: { type: 'object', additionalProperties: false, properties: {} }, thinkingSummary: true,
      memoryUserId: 'user:42@app', show: ['chart', 'card', 'file'], webSearch: true,
    };

    assert.equal(await controller.stream({
      ...query,
      attachments: [
        { title: 'reading.pdf', mediaType: 'application/pdf', data: Buffer.from('%PDF-1.7') },
        { mediaType: 'text/plain', data: 'शनि दशम भाव में' },
      ],
      tools: [savedDates],
    }), words);
    assert.deepEqual(sent[0].body, {
      ...query,
      attachments: [
        { type: 'document', title: 'reading.pdf', source: { type: 'base64', media_type: 'application/pdf', data: 'JVBERi0xLjc=' } },
        { type: 'document', source: { type: 'text', media_type: 'text/plain', data: 'शनि दशम भाव में' } },
      ],
      tools: [savedDates],
    });
    assert.deepEqual(besideOf(controller.snapshot()), {
      toolCalls: toolUse, charts: [chart], cards: [card], files: [file], answerLimited: { reason: 'length' }, webSearch,
      thinkingSummary: 'Lagna dekha.',
    });

    const toolResults = [{ toolUseId: 'call_1', content: { dates: ['2027-02-14'] } }];
    assert.equal(await controller.stream({ ...query, toolTurnId: 'turn_1', toolResults }), words);
    assert.deepEqual(sent[1].body, { ...query, toolTurnId: 'turn_1', toolResults });
    assert.equal(controller.snapshot().error, null);
    assert.deepEqual(besideOf(controller.snapshot()), nothingBeside);
  });

  test(`a reply does not send the files or tool results of the turn before again: ${question}`, { timeout: 10_000 }, async () => {
    const askUser = { call_id: 'call_ask', questions: [{ id: 'q1', header: 'Focus', question: words, options: [{ label: 'करियर' }, { label: 'विवाह' }] }] };
    const { client, sent } = clientWith(() => sse([['ask_user', askUser], ['completed', { success: true, response: words, conversationId: 'conv_1' }]]));
    const controller = built.createAskStreamController(client);
    await controller.stream({
      question, birthDetails, speed: 'pro-ultra', memoryUserId: 'user_42', show: ['card'],
      attachments: [{ mediaType: 'text/plain', data: words }], toolTurnId: 'turn_1',
      toolResults: [{ toolUseId: 'call_1', content: 'नहीं मिला', isError: true }],
    });
    await controller.reply('करियर');
    assert.deepEqual(sent[1].body, {
      question: 'करियर', conversationId: 'conv_1', birthDetails, speed: 'pro-ultra', memoryUserId: 'user_42', show: ['card'],
    });
  });
}
