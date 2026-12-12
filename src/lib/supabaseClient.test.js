import { describe, it, expect, vi, afterEach } from 'vitest'
import { supabase } from './supabaseClient'

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('sesión vencida (JWT expired)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('renueva la sesión y repite la consulta con el token nuevo', async () => {
    const calls = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      calls.push(new Headers(init?.headers).get('Authorization'))
      return calls.length === 1
        ? json(401, { code: 'PGRST303', message: 'JWT expired' })
        : json(200, [{ id: 1 }])
    })
    vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValue({ data: { session: { access_token: 'token-nuevo' } }, error: null })

    const { data, error } = await supabase.from('transactions').select('id')

    expect(error).toBeNull()
    expect(data).toEqual([{ id: 1 }])
    expect(calls).toHaveLength(2)
    expect(calls[1]).toBe('Bearer token-nuevo')
  })

  it('si no se puede renovar, cierra sesión y devuelve el error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(401, { code: 'PGRST303', message: 'JWT expired' }))
    vi.spyOn(supabase.auth, 'refreshSession').mockResolvedValue({ data: { session: null }, error: new Error('refresh token vencido') })
    const signOut = vi.spyOn(supabase.auth, 'signOut').mockResolvedValue({ error: null })

    const { error } = await supabase.from('transactions').select('id')

    expect(error?.message).toMatch(/JWT expired/)
    expect(signOut).toHaveBeenCalled()
  })

  it('otros errores 401 no disparan la renovación', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(401, { code: '42501', message: 'permission denied' }))
    const refresh = vi.spyOn(supabase.auth, 'refreshSession')

    await supabase.from('transactions').select('id')

    expect(refresh).not.toHaveBeenCalled()
  })
})
