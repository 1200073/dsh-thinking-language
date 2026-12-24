/**
 * @local/dsh-thinking-language
 *
 * Adds a small, live system-prompt section that tells the model which language
 * to use for its internal reasoning. The mode lives in this plugin's volatile
 * Config so the composer control can change it without reloading the plugin
 * and without editing the profile by hand.
 */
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

const INSTRUCTIONS = {
  zh: [
    '## 内部推理语言',
    '全部内部推理（包括规划、分析、工具调用决策和自检）必须使用简体中文。',
    '不要用英文或其他语言进行推理；若思路切换到其他语言，立即切回简体中文。',
    '代码、标识符、文件路径、URL 和原文引用保持原样。',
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
