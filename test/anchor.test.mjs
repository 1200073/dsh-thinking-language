import test from 'node:test'
import assert from 'node:assert/strict'
import {
  apply,
  detectEnglishToolWashout,
  extractLatestStepToolOutputs,
} from '../index.js'

const assistant = { type: 'assistant/message' }
const toolResult = (text) => ({
  type: 'tool/result',
  data: { message: { role: 'tool', content: [{ type: 'text', text }] } },
})

test('extracts tool results after the most recent assistant message', () => {
  const events = [
    assistant,
    toolResult('old output'),
    assistant,
    { type: 'tool/call', data: {} },
    toolResult('new output one'),
    toolResult('new output two'),
    { type: 'step/end', data: {} },
  ]
  assert.deepEqual(extractLatestStepToolOutputs(events), ['new output one', 'new output two'])
})

test('reports whether an assistant message was in the scanned slice', () => {
  assert.equal(extractLatestStepToolOutputs([toolResult('no assistant here')]), null)
  assert.deepEqual(extractLatestStepToolOutputs([assistant, { type: 'step/end' }]), [])
})

test('extracts plain and nested tool-result text blocks', () => {
  assert.deepEqual(extractLatestStepToolOutputs([
    assistant,
    { type: 'tool/result', data: { message: { content: 'plain text' } } },
    {
      type: 'tool/result',
      data: {
        message: {
          content: [
            { type: 'tool-result', content: [{ type: 'text', text: 'nested text' }] },
            { type: 'image', data: 'ignored' },
          ],
        },
      },
    },
  ]), ['plain text', 'nested text'])
})

test('triggers sparse_en_150 only at 150 Latin letters and 60% ratio', () => {
  assert.equal(detectEnglishToolWashout(['A'.repeat(149)]).triggered, false)
  assert.equal(detectEnglishToolWashout(['A'.repeat(150)]).triggered, true)
  assert.equal(detectEnglishToolWashout(['A'.repeat(150) + '中'.repeat(100)]).triggered, true)
  assert.equal(detectEnglishToolWashout(['A'.repeat(150) + '中'.repeat(101)]).triggered, false)
  assert.deepEqual(detectEnglishToolWashout(['中文 123', 'A'.repeat(100)]), {
    triggered: false,
    toolCount: 2,
    enChars: 100,
    zhChars: 2,
    enRatio: 100 / 102,
  })
})

test('aggregates across all tool outputs in one step', () => {
  assert.equal(detectEnglishToolWashout(['A'.repeat(80), 'B'.repeat(70)]).triggered, true)
  assert.equal(detectEnglishToolWashout([]).triggered, false)
})

function setup(mode) {
  const handlers = []
  const ctx = {
    effect(fn) {
      fn()
      return () => {}
    },
    systemPrompt: {
      section() {
        return () => {}
      },
    },
    on(name, handler) {
      if (name === 'agent/pre-step') handlers.push(handler)
      return () => {}
    },
    inject() {},
    get() {
      return undefined
    },
  }
  apply(ctx, { mode: { get: () => mode } })
  assert.equal(handlers.length, 1)
  return handlers[0]
}

function payloadWith(events, messages = []) {
  return {
    messages: [],
    turn: 2,
    step: 1,
    agent: {
      session: {
        seq: events.length,
        async readEvents(from = 0, to = events.length) {
          return events.slice(from, to)
        },
      },
    },
  }
}

test('Chinese mode appends one Chinese anchor after English-heavy tool output', async () => {
  const handler = setup('zh')
  const payload = payloadWith([assistant, toolResult('A'.repeat(160))])
  const decision = { kind: 'enter', messages: [] }
  const result = await handler(payload, async () => decision)
  assert.equal(result.kind, 'enter')
  assert.equal(result.messages.length, 1)
  const [message] = result.messages
  assert.equal(message.role, 'user')
  assert.equal(message.source.kind, 'thinking-language')
  assert.match(message.content[0].text, /^<system-reminder>\n【中文思考锚点】/)
  assert.match(message.content[0].text, /严禁改用英文思维链/)
  assert.notEqual(result, decision)
})

test('Chinese mode does not anchor on Chinese-heavy or short tool output', async () => {
  const handler = setup('zh')
  for (const events of [
    [assistant, toolResult('这是中文工具结果，说明当前步骤主要在处理中文文本。')],
    [assistant, toolResult('A'.repeat(149))],
    [assistant],
  ]) {
    const decision = { kind: 'enter', messages: [] }
    const result = await handler(payloadWith(events), async () => decision)
    assert.equal(result.messages.length, 0)
  }
})

test('Free and English modes never add an anchor', async () => {
  for (const mode of ['free', 'en']) {
    const handler = setup(mode)
    const decision = { kind: 'enter', messages: [] }
    const result = await handler(payloadWith([assistant, toolResult('A'.repeat(160))]), async () => decision)
    assert.equal(result.messages.length, 0)
  }
})

test('does not duplicate an anchor already present in the step batch', async () => {
  const handler = setup('zh')
  const existing = {
    role: 'user',
    content: [{ type: 'text', text: '<system-reminder>\n【中文思考锚点】already here\n</system-reminder>' }],
  }
  const decision = { kind: 'enter', messages: [existing] }
  const result = await handler(payloadWith([assistant, toolResult('A'.repeat(160))]), async () => decision)
  assert.equal(result.messages.length, 1)
  assert.equal(result.messages[0], existing)
})

test('a broken/empty session read leaves the step untouched', async () => {
  const handler = setup('zh')
  const decision = { kind: 'enter', messages: [] }
  const payload = {
    agent: {
      session: {
        seq: 3,
        async readEvents() {
          throw new Error('session unavailable')
        },
      },
    },
  }
  const result = await handler(payload, async () => decision)
  assert.equal(result, decision)
})
