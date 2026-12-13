import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { DaysInStageChip, LateChip, OverdueChip, StageChip, StatusChip } from './Chips'

test('stage chips say the stage name', () => {
  for (const [stage, label] of [
    ['new', 'New'],
    ['qualified', 'Qualified'],
    ['proposal', 'Proposal'],
    ['negotiation', 'Negotiation'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ] as const) {
    render(<StageChip stage={stage} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  }
})

test('status chips say the status, with dots as extra help', () => {
  const { container } = render(<StatusChip status="qualified" />)
  expect(screen.getByText('Qualified')).toBeInTheDocument()
  expect(container.querySelectorAll('.dot.on')).toHaveLength(2)
  render(<StatusChip status="lead" />)
  render(<StatusChip status="customer" />)
  expect(screen.getByText('Lead')).toBeInTheDocument()
  expect(screen.getByText('Customer')).toBeInTheDocument()
})

test('late, overdue and days in stage chips have text', () => {
  render(
    <>
      <LateChip />
      <OverdueChip />
      <DaysInStageChip days={30} />
      <DaysInStageChip days={1} />
    </>,
  )
  expect(screen.getByText('Late')).toBeInTheDocument()
  expect(screen.getByText('Overdue')).toBeInTheDocument()
  expect(screen.getByText('30 days in stage')).toBeInTheDocument()
  expect(screen.getByText('1 day in stage')).toBeInTheDocument()
})
