import { needsAccountChoice } from './manager'

describe('needsAccountChoice', () => {
  const cursor = (userId: string) => ({ userId, lastPullAt: null, lastPushAt: null })
  it('primo collegamento del dispositivo: si unisce senza chiedere', () => {
    expect(needsAccountChoice(null, 'u1')).toBe(false)
  })
  it('stesso account di prima: niente domanda', () => {
    expect(needsAccountChoice(cursor('u1'), 'u1')).toBe(false)
  })
  it('dati di un altro account: si chiede', () => {
    expect(needsAccountChoice(cursor('u1'), 'u2')).toBe(true)
  })
})
