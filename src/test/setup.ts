import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'

// jsdom non ha matchMedia: nei test vale sempre il layout telefono
// (i test con `@vitest-environment node`, es. la funzione del server, non hanno window)
if (typeof window !== 'undefined' && !window.matchMedia)
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
