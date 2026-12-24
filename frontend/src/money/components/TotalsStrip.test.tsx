import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import TotalsStrip from './TotalsStrip'

test('shows each total it is given, in dollars and cents', () => {
  render(
    <TotalsStrip
      label="Quote totals"
      totals={[
        { label: 'Draft', cents: 123456, note: '3 quotes' },
        { label: 'Sent', cents: 0 },
      ]}
    />,
  )
  const strip = within(screen.getByRole('region', { name: 'Quote totals' }))
  expect(strip.getByText('Draft').nextSibling).toHaveTextContent('$1,234.56')
  expect(strip.getByText('3 quotes')).toBeInTheDocument()
  expect(strip.getByText('Sent').nextSibling).toHaveTextContent('$0.00')
})
