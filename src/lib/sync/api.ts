import type { z } from 'zod'
import {
  bootstrapResponseSchema,
  initResponseSchema,
  pullResponseSchema,
  pushResponseSchema,
} from './schemas'
import type { Changes } from './schemas'

type Envelope<T extends z.ZodType> = z.infer<T>

const post = async <T extends z.ZodType>(
  endpoint: string,
  payload: Record<string, unknown>,
  schema: T,
  signal?: AbortSignal,
): Promise<z.infer<T>> => {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 20_000)

  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        // text/plain обходит CORS-preflight, который Apps Script не обрабатывает.
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: signal ?? controller.signal,
    })
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Сервер не ответил за 20 секунд', { cause: error })
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
  }

  if (!response.ok) {
    throw new Error(`Сервер ответил ${response.status}`)
  }

  let json: unknown
  try {
    json = await response.json()
  } catch {
    throw new Error('Сервер вернул не JSON. Проверь URL веб-приложения.')
  }

  const parsed = schema.safeParse(json)
  if (!parsed.success) {
    throw new Error('Неожиданный формат ответа. Проверь версию Apps Script.')
  }

  return parsed.data as Envelope<T>
}

const unwrap = <T extends { ok: true; data: unknown } | { ok: false; error: string }>(
  result: T,
): Extract<T, { ok: true }>['data'] => {
  if (!result.ok) throw new Error(result.error)
  return result.data as Extract<T, { ok: true }>['data']
}

export const bootstrapTable = async (
  endpoint: string,
  token: string,
  signal?: AbortSignal,
) => {
  const result = await post(
    endpoint,
    { action: 'bootstrap', token },
    bootstrapResponseSchema,
    signal,
  )
  return unwrap(result)
}

export const initTable = async (
  endpoint: string,
  token: string,
  signal?: AbortSignal,
) => {
  const result = await post(
    endpoint,
    { action: 'init', token },
    initResponseSchema,
    signal,
  )
  return unwrap(result)
}

export const pushChanges = async (
  endpoint: string,
  token: string,
  changes: Changes,
  signal?: AbortSignal,
) => {
  const result = await post(
    endpoint,
    { action: 'push', token, changes },
    pushResponseSchema,
    signal,
  )
  return unwrap(result)
}

export const pullChanges = async (
  endpoint: string,
  token: string,
  sinceRev: number,
  signal?: AbortSignal,
) => {
  const result = await post(
    endpoint,
    { action: 'pull', token, sinceRev },
    pullResponseSchema,
    signal,
  )
  return unwrap(result)
}
