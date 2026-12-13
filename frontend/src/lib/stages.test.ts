import { describe, expect, test } from 'vitest'
import { allowedStatuses, formStageOptions, moveKind, moveOptions, STAGES, stageInfo, usualProbability } from './stages'

describe('move options', () => {
  test('an open deal can move to any other stage', () => {
    expect(moveOptions('proposal')).toEqual(['new', 'qualified', 'negotiation', 'won', 'lost'])
  })
  test('a Won deal can only be reopened at an open stage, never moved to Lost', () => {
    expect(moveOptions('won')).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
  })
  test('a Lost deal can only be reopened at an open stage, never moved to Won', () => {
    expect(moveOptions('lost')).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
  })
  test('move kinds match the backend', () => {
    expect(moveKind('won', 'lost')).toBe('refused')
    expect(moveKind('lost', 'won')).toBe('refused')
    expect(moveKind('won', 'new')).toBe('reopen')
    expect(moveKind('new', 'won')).toBe('move')
    expect(moveKind('new', 'new')).toBe('same')
  })
})

test('form stage options', () => {
  expect(formStageOptions(null)).toHaveLength(6)
  expect(formStageOptions('qualified')).toHaveLength(6)
  expect(formStageOptions('won')).toEqual(['won', 'new', 'qualified', 'proposal', 'negotiation'])
})

test('usual probabilities', () => {
  expect(
    ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].map((s) => usualProbability(s as never)),
  ).toEqual([5, 20, 40, 70, 100, 0])
})

test('statuses only move forward', () => {
  expect(allowedStatuses(null)).toEqual(['lead', 'qualified', 'customer'])
  expect(allowedStatuses('qualified')).toEqual(['qualified', 'customer'])
  expect(allowedStatuses('customer')).toEqual(['customer'])
})

test('stage colors and tints are token references', () => {
  for (const stage of STAGES) {
    expect(stage.color).toBe(`var(--stage-${stage.id})`)
    expect(stage.tint).toMatch(/^var\(--[\w-]+\)$/)
  }
  expect(stageInfo('new').tint).toBe('var(--tint-new)')
  expect(stageInfo('won').tint).toBe('var(--neutral)')
})
