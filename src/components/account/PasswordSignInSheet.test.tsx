import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PasswordSignInSheet } from './PasswordSignInSheet'

afterEach(cleanup)

describe('the self-host sign-in sheet', () => {
  it('hands the trimmed email and the password to the login call, then closes', async () => {
    const onLogin = vi.fn(async () => true)
    const onOpenChange = vi.fn()
    render(<PasswordSignInSheet open onOpenChange={onOpenChange} busy={false} onLogin={onLogin} />)
    await userEvent.type(screen.getByLabelText('Email'), '  me@example.com ')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(onLogin).toHaveBeenCalledWith('me@example.com', 'correct horse battery')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stays open and clears the password when the server refuses', async () => {
    const onOpenChange = vi.fn()
    render(<PasswordSignInSheet open onOpenChange={onOpenChange} busy={false} onLogin={async () => false} />)
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong password!!')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(onOpenChange).not.toHaveBeenCalled()
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
  })

  it('does not call login with an empty field', async () => {
    const onLogin = vi.fn(async () => true)
    render(<PasswordSignInSheet open onOpenChange={() => {}} busy={false} onLogin={onLogin} />)
    await userEvent.type(screen.getByLabelText('Email'), 'me@example.com{Enter}')
    expect(onLogin).not.toHaveBeenCalled()
  })
})
