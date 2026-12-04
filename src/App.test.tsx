import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import App from './App'

describe('App', () => {
  it('renders the application shell and welcome content', () => {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(App)),
    )
    expect(html).toContain('Abide')
    expect(html).toContain('A quiet place to begin')
  })
})