import { describe, expect, test } from 'vitest'
import { formatDate, formatDateTime, fullDate, money, moneyShort, monthName, toLocalInput, zoneName } from './format'

describe('money', () => {
  test('in full, with "$" and commas', () => {
    expect(money(12500)).toBe('$12,500')
    expect(money(1144350)).toBe('$1,144,350')
    expect(money(0)).toBe('$0')
  })
  test('short for chart axes', () => {
    expect(moneyShort(50000)).toBe('$50K')
    expect(moneyShort(1500000)).toBe('$1.5M')
  })
})

describe('dates and times include a zone name', () => {
  test('US Eastern uses letters, with daylight saving', () => {
    expect(formatDate('2026-12-10', 'America/New_York')).toBe('Dec 10, 2026 EST')
    expect(formatDate('2026-07-04', 'America/New_York')).toBe('Jul 4, 2026 EDT')
  })
  test('London uses GMT', () => {
    expect(formatDate('2026-12-10', 'Europe/London')).toBe('Dec 10, 2026 GMT')
  })
  test('other zones show a zone name', () => {
    const text = formatDate('2026-12-10', 'Asia/Kolkata')
    expect(text.startsWith('Dec 10, 2026 ')).toBe(true)
    expect(text).toMatch(/GMT\+0?5:30|IST/)
  })
  test('date and time in the zone', () => {
    expect(formatDateTime('2026-12-10T20:15:00Z', 'America/New_York')).toBe('Dec 10, 2026, 3:15 PM EST')
    expect(formatDateTime('2026-12-10T20:15:00Z', 'Asia/Tokyo')).toMatch(/^Dec 11, 2026, 5:15 AM (GMT\+9|JST)$/)
  })
  test('empty date shows nothing', () => {
    expect(formatDate(null, 'America/New_York')).toBe('')
  })
  test('zone name', () => {
    expect(zoneName('America/Los_Angeles', new Date('2026-12-10T12:00:00Z'))).toBe('PST')
  })
})

test('a full date is the day in the zone, even when it is already tomorrow in UTC', () => {
  expect(fullDate(new Date('2026-12-20T02:00:00Z'), 'America/New_York')).toBe('December 19, 2026')
  expect(fullDate(new Date('2026-12-20T12:00:00Z'), 'America/New_York')).toBe('December 20, 2026')
})

test('months and input values', () => {
  expect(monthName('2026-12')).toBe('Dec')
  expect(monthName('2026-11', 'long')).toBe('November')
  expect(toLocalInput('2026-12-10T15:00:00Z', 'America/New_York')).toBe('2026-12-10T10:00')
  expect(toLocalInput('2026-12-10T15:00:00Z', 'Asia/Kolkata')).toBe('2026-12-10T20:30')
})
