import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DateOverlayInput } from './DateOverlayInput'

describe('DateOverlayInput', () => {
  const proto = HTMLInputElement.prototype as HTMLInputElement & { showPicker?: () => void }
  const original = proto.showPicker
  afterEach(() => {
    proto.showPicker = original
  })

  it('al clic e con Invio apre il calendario del browser', () => {
    const showPicker = vi.fn()
    proto.showPicker = showPicker
    const onChange = vi.fn()
    render(<DateOverlayInput aria-label="Data" value="2026-12-11" onChange={onChange} />)
    const input = screen.getByLabelText('Data')
    expect(input).toHaveAttribute('type', 'date')
    fireEvent.click(input)
    expect(showPicker).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(showPicker).toHaveBeenCalledTimes(2)
    fireEvent.change(input, { target: { value: '2026-12-24' } })
    expect(onChange).toHaveBeenCalled()
  })

  it('senza showPicker (browser vecchi) o se il browser lo rifiuta non dà errori', () => {
    proto.showPicker = undefined as unknown as () => void
    render(<DateOverlayInput aria-label="Data" defaultValue="" />)
    expect(() => fireEvent.click(screen.getByLabelText('Data'))).not.toThrow()
    proto.showPicker = () => {
      throw new DOMException('not allowed', 'NotAllowedError')
    }
    expect(() => fireEvent.click(screen.getByLabelText('Data'))).not.toThrow()
  })
})
