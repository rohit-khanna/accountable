import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import PageTitle from './PageTitle'

const MESSAGE = 'Updating the data on this page'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const title = (fetching: boolean) => <PageTitle fetching={fetching}>Deals</PageTitle>
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

function expectShown(shown: boolean) {
  expect(screen.getByTestId('refresh').querySelectorAll('svg')).toHaveLength(shown ? 1 : 0)
  expect(screen.queryAllByText(MESSAGE)).toHaveLength(shown ? 1 : 0)
}

test('the icon and its message show once a fetch has run for 300 ms, and go when it ends', () => {
  const { rerender } = render(title(true))
  wait(299)
  expectShown(false)
  wait(1)
  expectShown(true)
  expect(screen.getByText(MESSAGE)).toHaveAttribute('aria-live', 'polite')
  rerender(title(false))
  expectShown(false)
})

test('a quick fetch never shows them, and the next fetch starts counting again', () => {
  const { rerender } = render(title(true))
  wait(200)
  rerender(title(false))
  wait(1000)
  expectShown(false)
  rerender(title(true))
  wait(200)
  expectShown(false)
  wait(100)
  expectShown(true)
})

test('the name of the title does not change while they show', () => {
  render(title(true))
  wait(300)
  expectShown(true)
  expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Deals')
})
