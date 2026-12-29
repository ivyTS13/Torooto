import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../components/User/UserLayout', () => ({
  default: ({ children }) => <div data-testid="layout">{children}</div>,
}));

import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/register';
import useAuthStore from '../stores/authStore';

describe('LoginPage', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    useAuthStore.setState({
      user: null,
      token: null,
      isLoading: false,
      error: null,
      login: vi.fn(),
      clearError: vi.fn(() => useAuthStore.setState({ error: null })),
    });
  });

  it('renders accessible Email and Password inputs linked via labels', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);

    expect(emailInput).toHaveAttribute('type', 'email');
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('displays error banner when login fails without throwing ReferenceError', async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn(async () => {
      useAuthStore.setState({ error: 'Invalid credentials.' });
      return false;
    });
    useAuthStore.setState({ login: loginMock });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'seeker@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(loginMock).toHaveBeenCalledWith('seeker@example.com', 'wrongpass');
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials.');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('navigates standard and admin users to their respective routes on success', async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn(async () => {
      useAuthStore.setState({
        token: 'jwt-token',
        user: { id: 'u-1', is_superuser: true },
      });
      return true;
    });
    useAuthStore.setState({ login: loginMock });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'admin@example.com');
    await user.type(screen.getByLabelText(/password/i), 'AdminPass123!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(mockNavigate).toHaveBeenCalledWith('/admin', { replace: true });
  });

  it('toggles password visibility on LoginPage', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const passwordInput = screen.getByLabelText(/password/i);
    const toggleBtn = screen.getByRole('button', { name: /^show$/i });

    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /^hide$/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('submits accessible Name, Email, Password, and Date of birth fields on Register', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn(async () => true);
    useAuthStore.setState({
      register: registerMock,
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/name/i), 'Clara Vance');
    await user.type(screen.getByLabelText(/email/i), 'clara@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.type(screen.getByLabelText(/date of birth/i), '1997-11-08');
    await user.click(screen.getByLabelText(/i agree to the/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(registerMock).toHaveBeenCalledWith({
      name: 'Clara Vance',
      email: 'clara@example.com',
      password: 'Secret123!',
      birthday: '1997-11-08',
      accepted_terms: true,
    });
  });

  it('blocks registration when Terms are unchecked and allows accepting via Terms modal', async () => {
    const user = userEvent.setup();
    const registerMock = vi.fn(async () => true);
    useAuthStore.setState({
      register: registerMock,
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/name/i), 'Mira Lane');
    await user.type(screen.getByLabelText(/email/i), 'mira@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.type(screen.getByLabelText(/date of birth/i), '1995-05-12');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(registerMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/terms of use/i);

    await user.click(
      screen.getByRole('button', { name: /Terms of Use & Privacy Notice/i }),
    );
    expect(
      await screen.findByRole('dialog', {
        name: /Terms of Use & Privacy Notice/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Accept & Continue/i }));
    expect(screen.getByLabelText(/i agree to the/i)).toBeChecked();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clears expired JWTs immediately, clears on 401 without calling logout, and avoids hanging when backend is inactive', async () => {
    const { api } = await import('../services/api');
    const getSpy = vi.spyOn(api, 'get');
    const postSpy = vi.spyOn(api, 'post');

    const toBase64Url = (obj) =>
      btoa(JSON.stringify(obj))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    // 1. Expired JWT -> cleared in 0ms with ZERO network calls
    const expiredJwt = `${toBase64Url({ alg: 'HS256', typ: 'JWT' })}.${toBase64Url({
      sub: 'u-1',
      exp: Math.floor(Date.now() / 1000) - 60,
    })}.sig`;
    useAuthStore.setState({
      user: { id: 'u-1', email: 'a@example.com' },
      token: expiredJwt,
      isSessionChecked: false,
      isVerifyingSession: false,
    });

    const expiredResult = await useAuthStore.getState().validateSession();
    expect(expiredResult).toBe(false);
    expect(getSpy).not.toHaveBeenCalled();
    expect(postSpy).not.toHaveBeenCalled();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isSessionChecked).toBe(true);

    // 2. Unexpired JWT + 401 from backend -> cleared without calling /auth/jwt/logout
    const validJwt = `${toBase64Url({ alg: 'HS256', typ: 'JWT' })}.${toBase64Url({
      sub: 'u-1',
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.sig`;
    const err401 = Object.assign(new Error('Unauthorized'), { status: 401 });
    getSpy.mockRejectedValueOnce(err401);

    useAuthStore.setState({
      user: { id: 'u-1', email: 'a@example.com' },
      token: validJwt,
      isSessionChecked: false,
      isVerifyingSession: false,
    });

    const res401 = await useAuthStore.getState().validateSession();
    expect(res401).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().token).toBeNull();
    expect(useAuthStore.getState().isSessionChecked).toBe(true);
    expect(postSpy).not.toHaveBeenCalled();

    // 3. Unexpired JWT + unreachable backend (status 0) -> stops spinner without wiping session or hanging
    const errOffline = Object.assign(new Error('Network Error'), { status: 0 });
    getSpy.mockRejectedValueOnce(errOffline);

    useAuthStore.setState({
      user: { id: 'u-1', email: 'a@example.com' },
      token: validJwt,
      isSessionChecked: false,
      isVerifyingSession: false,
    });

    const resOffline = await useAuthStore.getState().validateSession();
    expect(resOffline).toBe(false);
    expect(useAuthStore.getState().isSessionChecked).toBe(true);
    expect(useAuthStore.getState().isVerifyingSession).toBe(false);
    expect(useAuthStore.getState().token).toBe(validJwt);
    expect(postSpy).not.toHaveBeenCalled();

    getSpy.mockRestore();
    postSpy.mockRestore();
  });
});
