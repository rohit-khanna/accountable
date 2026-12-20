import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { NO_CONNECTION, WRONG_PASSWORD } from '../lib/session'
import { auth } from '../test-session'
import SignIn from './SignIn'

afterEach(() => vi.clearAllMocks())

async function fillAndSubmit() {
  const user = userEvent.setup()
  render(<SignIn />)
  await user.type(screen.getByLabelText('Email'), ' jane@acme.com ')
  await user.type(screen.getByLabelText('Password'), ' secret ')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

test('sends the email without spaces around it, and the password exactly as typed', async () => {
  await fillAndSubmit()
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'jane@acme.com', password: ' secret ' })
})

test.each([
  ['a wrong password', 400, WRONG_PASSWORD],
  ['a lost connection', 0, NO_CONNECTION],
])('%s shows its message, read out by screen readers, and can be tried again', async (_what, status, message) => {
  auth.signInWithPassword.mockResolvedValueOnce({ error: { status, message: 'from Supabase' } })
  const user = await fillAndSubmit()
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(auth.signInWithPassword).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('the button cannot be pressed twice', async () => {
  auth.signInWithPassword.mockReturnValueOnce(new Promise(() => {}))
  const user = await fillAndSubmit()
  const button = screen.getByRole('button', { name: 'Sign in' })
  expect(button).toBeDisabled()
  await user.click(button)
  expect(auth.signInWithPassword).toHaveBeenCalledTimes(1)
})
