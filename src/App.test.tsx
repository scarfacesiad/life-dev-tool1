import { render, screen } from '@testing-library/react'
import App from './App'

test('mostra il nome dell’app', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'UrLife' })).toBeInTheDocument()
})
