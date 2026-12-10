import { render, screen } from '@testing-library/react'
import App from './App'

test('mostra la navigazione con tutte le sezioni', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: /^Buon/ })).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /Personale/ }).length).toBeGreaterThan(0)
})
