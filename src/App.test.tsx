import { render, screen } from '@testing-library/react'
import App from './App'

test('mostra la navigazione con tutte le sezioni', async () => {
  render(<App />)
  // le pagine sono caricate su richiesta (React.lazy): la Home arriva dopo un attimo
  expect(
    await screen.findByRole('heading', { level: 1, name: /^Buon/ }, { timeout: 5000 }),
  ).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /Personale/ }).length).toBeGreaterThan(0)
})
