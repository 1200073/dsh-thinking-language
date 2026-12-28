/**
 * @local/dsh-thinking-language
 *
 * Adds a live system-prompt section that tells the model which language to use
 * for its internal reasoning. In Chinese mode it also adds a sparse per-step
 * anchor after English-heavy tool results, without rewriting earlier messages.
 * The mode lives in volatile Config so the composer control can change it
 * without reloading the plugin and without editing the profile by hand.
 */
import { randomUUID } from 'node:crypto'
import z from '@deepseek-ai/schemastery'

export const name = 'thinking-language'
export const inject = ['systemPrompt']

const PACKAGE_NAME = '@local/dsh-thinking-language'
const MODES = ['free', 'zh', 'en']
const DEFAULT_MODE = 'free'
const SECTION_NAME = 'thinking-language:policy'
// Prompt sections from shipped features occupy 0–10200. Placing this just
// after the team policy (600) keeps it near the top and before tool guidance.
const SECTION_ORDER = 650
const ROUTE_PATH = '/api/thinking-language/mode'

// Chinese mode only: after a step whose tool results are mostly English, add
// one short reminder to the next step. Thresholds follow the sparse washout
// anchor idea from cot-lang-bench (https://github.com/higekibaka/cot-lang-bench,
// MIT); this is a fresh implementation for our plugin.
const SPARSE_ANCHOR_MIN_LATIN = 150
const SPARSE_ANCHOR_MIN_RATIO = 0.6
const SPARSE_ANCHOR_MARKER = '【中文思考锚点】'
const SPARSE_ANCHOR_TEXT =
  `${SPARSE_ANCHOR_MARKER}上一步工具输出以英文为主。当前仍是中文思考模式：请继续全程使用简体中文进行内部推理（思维链 / reasoning），严禁改用英文思维链；代码、命令名、标识符、文件路径、URL、报错原文和数学符号可以保留原文。继续当前任务。`

const INSTRUCTIONS = {
  zh: [
    '## 内部推理语言（中文模式）',
    '全部内部推理（包括规划、分析、工具调用决策、自检和复核）必须使用简体中文完成思维链（reasoning）。',
    '严禁使用英文思维链：不要在列举提纲、推导公式、拆解代码路径、检查日志或复核结论时滑回英文句式；若冒出英文推理句，立即切回简体中文继续。',
    '代码、命令名、标识符、文件路径、URL、报错原文、专有协议名与数学符号可以保留原文，不必生硬翻译。',
    '本要求适用于每一轮、每一步和每次工具调用之后；工具输出的语言不改变本要求。',
    '此要求只约束内部推理，不改变最终回答的语言；回答仍按用户语言与正常要求。',
  ].join('\n'),
  en: [
    '## Internal reasoning language',
    'Use English for all internal reasoning, including planning, analysis, tool-use decisions, and self-checks.',
    'Do not reason in another language; if a thought starts in another language, switch back to English immediately.',
    'Keep code, identifiers, file paths, URLs, and exact quoted strings unchanged.',
    'This rule governs internal reasoning only, not the final answer; answer in the language the user expects.',
  ].join('\n'),
}

export const Config = z.object({
  mode: z
    .union([z.const('free'), z.const('zh'), z.const('en')])
    .default(DEFAULT_MODE)
    .volatile()
    .description('Internal reasoning language: free (no instruction), zh (Simplified Chinese), or en (English).'),
})

function sectionText(mode) {
  return mode === 'zh' || mode === 'en' ? INSTRUCTIONS[mode] : ''
}

const ASCII_LETTER_RE = /[A-Za-z]/g
const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff]/g

function extractContentText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  const chunks = []
  for (const part of content) {
    if (typeof part === 'string') {
      chunks.push(part)
      continue
    }
    if (!part || typeof part !== 'object') continue
    if (typeof part.text === 'string') {
      chunks.push(part.text)
      continue
    }
    if (part.type === 'tool_result' || part.type === 'tool-result') {
      chunks.push(extractContentText(part.content ?? part.text ?? part.output))
    }
  }
  return chunks.join('\n')
}

/**
 * Return the tool-result texts after the most recent assistant message.
 * `null` means no assistant/message was found in the supplied event slice, so
 * the caller should look farther back; an empty array means there were no tool
 * results after that assistant message.
 */
export function extractLatestStepToolOutputs(events) {
  if (!Array.isArray(events)) return null
  let lastAssistant = -1
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (events[index]?.type === 'assistant/message') {
      lastAssistant = index
      break
    }
  }
  if (lastAssistant === -1) return null

  const outputs = []
  for (let index = lastAssistant + 1; index < events.length; index += 1) {
    const event = events[index]
    if (event?.type !== 'tool/result') continue
    const text = extractContentText(event?.data?.message?.content)
    if (text) outputs.push(text)
  }
  return outputs
}

/**
 * Detect an English-heavy tool-output step using total Latin letters and the
 * Latin/(Latin+CJK) ratio, the same two-signal idea as sparse_en_150.
 */
export function detectEnglishToolWashout(toolOutputs, options = {}) {
  const minLatin = Number.isFinite(options.minLatin) ? options.minLatin : SPARSE_ANCHOR_MIN_LATIN
  const minRatio = Number.isFinite(options.minRatio) ? options.minRatio : SPARSE_ANCHOR_MIN_RATIO
  let enChars = 0
  let zhChars = 0
  let toolCount = 0

  for (const text of Array.isArray(toolOutputs) ? toolOutputs : []) {
    if (typeof text !== 'string' || text.length === 0) continue
    toolCount += 1
    enChars += text.match(ASCII_LETTER_RE)?.length ?? 0
    zhChars += text.match(CJK_CHAR_RE)?.length ?? 0
  }

  const langChars = enChars + zhChars
  const enRatio = langChars > 0 ? enChars / langChars : 0
  return {
    triggered: enChars >= minLatin && enRatio >= minRatio,
    toolCount,
    enChars,
    zhChars,
    enRatio,
  }
}

async function latestStepToolOutputs(session) {
  const end = session?.seq
  if (!Number.isInteger(end) || end <= 0 || typeof session?.readEvents !== 'function') return []
  for (const size of [64, 256, 1024]) {
    const from = Math.max(0, end - size)
    let events
    try {
      events = await session.readEvents(from, end)
    } catch {
      return []
    }
    const outputs = extractLatestStepToolOutputs(events)
    if (outputs !== null) return outputs
    if (from === 0) return []
  }
  try {
    return extractLatestStepToolOutputs(await session.readEvents()) ?? []
  } catch {
    return []
  }
}

function messagesContainAnchor(messages) {
  return Array.isArray(messages) && messages.some((message) =>
    extractContentText(message?.content).includes(SPARSE_ANCHOR_MARKER),
  )
}

function createAnchorMessage() {
  const textPart = Object.freeze({
    type: 'text',
    text: `<system-reminder>\n${SPARSE_ANCHOR_TEXT}\n</system-reminder>`,
  })
  const content = Object.freeze([textPart])
  const source = Object.freeze({
    kind: 'thinking-language',
    form: 'notice',
    summary: '中文思考锚点',
  })
  return Object.freeze({ id: randomUUID(), role: 'user', content, source })
}

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

async function readJson(request) {
  try {
    const body = await request.json()
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      return { error: json(400, { error: 'Request body must be a JSON object.' }) }
    }
    return { body }
  } catch {
    return { error: json(400, { error: 'Request body must be valid JSON.' }) }
  }
}

async function saveMode(ctx, wanted) {
  const editor = ctx.get('configEditor')
  if (typeof editor?.edit !== 'function') {
    return json(501, {
      error: 'This composition has no configEditor, so the thinking-language mode cannot be saved here.',
    })
  }
  const entry = editor.entries().find((candidate) => candidate?.options?.name === PACKAGE_NAME)
  if (entry === undefined) {
    return json(501, {
      error: `No addressable Loader entry was found for ${PACKAGE_NAME}.`,
    })
  }
  try {
    await editor.edit(entry, (current) => ({ ...current, mode: wanted }))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return json(409, { error: message })
  }
  return json(200, { ok: true, mode: wanted })
}

export function apply(ctx, config) {
  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: SECTION_NAME,
        order: SECTION_ORDER,
        interpolate: false,
        text: () => sectionText(config.mode.get()),
        retirement:
          'The thinking-language preference was removed. Internal reasoning language is no longer restricted.',
      }),
    'thinking-language: prompt section',
  )

  ctx.effect(
    () =>
      ctx.on(
        'agent/pre-step',
        async (payload, next) => {
          const decision = await next()
          if (decision?.kind !== 'enter' || config.mode.get() !== 'zh') return decision
          if (messagesContainAnchor(decision.messages)) return decision
          try {
            const outputs = await latestStepToolOutputs(payload?.agent?.session)
            if (!detectEnglishToolWashout(outputs).triggered) return decision
            return { ...decision, messages: [...decision.messages, createAnchorMessage()] }
          } catch {
            return decision
          }
        },
        { global: true, prepend: true },
      ),
    'thinking-language: sparse Chinese anchor',
  )

  ctx.inject(['connection'], (webCtx) => {
    const connection = webCtx.get('connection')
    if (connection === undefined) return
    webCtx.effect(
      () =>
        connection.fetch.register({
          path: ROUTE_PATH,
          methods: ['GET', 'POST'],
          requestBody: 'buffered',
          async fetch(request) {
            if (request.method === 'GET') {
              const editor = ctx.get('configEditor')
              return json(200, {
                mode: config.mode.get(),
                modes: [...MODES],
                writable: typeof editor?.edit === 'function',
              })
            }

            if (request.method === 'POST') {
              const parsed = await readJson(request)
              if (parsed.error !== undefined) return parsed.error
              const wanted = typeof parsed.body.mode === 'string'
                ? parsed.body.mode.trim().toLowerCase()
                : ''
              if (!MODES.includes(wanted)) {
                return json(400, { error: `mode must be one of: ${MODES.join(', ')}.` })
              }
              if (wanted === config.mode.get()) {
                return json(200, { ok: true, mode: wanted })
              }
              return saveMode(ctx, wanted)
            }

            return json(405, { error: 'Method not allowed.' })
          },
        }),
      'thinking-language: mode route',
    )
  })
}
