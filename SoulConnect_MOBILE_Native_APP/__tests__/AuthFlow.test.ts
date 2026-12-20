import {
  LoginRequiredActionError,
  exchangeKeycloakCode,
  loginWithPassword,
  resetMobilePasswordWithOtp,
  sendMobileForgotOtp,
  updatePassword,
  verifyMobileForgotOtp,
} from '../src/services/api';

describe('Keycloak fresh-password and update-password API flows', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('loginWithPassword throws LoginRequiredActionError for UPDATE_PASSWORD_REQUIRED', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        success: false,
        error: 'update_password_required',
        code: 'UPDATE_PASSWORD_REQUIRED',
        requiresPasswordUpdate: true,
        requiredActions: ['UPDATE_PASSWORD'],
        userHint: {email: 'newuser@example.com', username: 'newuser'},
        message: 'Your account uses a temporary password. Please set a new password to continue.',
      }),
    } as any);

    await expect(loginWithPassword('newuser@example.com', 'Temp@123')).rejects.toMatchObject({
      name: 'LoginRequiredActionError',
      requiresPasswordUpdate: true,
      errorCode: 'UPDATE_PASSWORD_REQUIRED',
      email: 'newuser@example.com',
      username: 'newuser',
    });
  });

  test('loginWithPassword throws LoginRequiredActionError for legacy setup-required message', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        success: false,
        error: 'invalid_grant',
        message: 'Account requires setup or verification. Please check your email.',
      }),
    } as any);

    let caught: unknown;
    try {
      await loginWithPassword('newuser@example.com', 'Temp@123');
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(LoginRequiredActionError);
    expect((caught as LoginRequiredActionError).requiresPasswordUpdate).toBe(true);
  });

  test('updatePassword returns fresh tokens when provided by backend', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        message: 'Password updated successfully!',
        tokens: {
          access_token: 'acc-123',
          refresh_token: 'ref-123',
          id_token: 'id-123',
        },
      }),
    } as any);

    const res = await updatePassword(null, {
      email: 'newuser@example.com',
      currentPassword: 'Temp@123',
      newPassword: 'FreshPassword@123',
      temporary: false,
      logoutOtherSessions: false,
    });

    expect(res.ok).toBe(true);
    expect(res.tokens?.access_token).toBe('acc-123');
    expect(res.tokens?.refresh_token).toBe('ref-123');
  });

  test('exchangeKeycloakCode exchanges authorization code and PKCE verifier', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: 'kc-access',
        refresh_token: 'kc-refresh',
        id_token: 'kc-id',
      }),
    } as any);

    const tokens = await exchangeKeycloakCode('auth-code-1', 'verifier-1');
    expect(tokens.access_token).toBe('kc-access');
    expect(tokens.refresh_token).toBe('kc-refresh');
  });

  test('mobile forgot-password mail OTP send -> verify -> reset returns tokens for sign-in', async () => {
    globalThis.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          email: 'member@example.com',
          message: 'A 6-digit OTP has been sent to member@example.com.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          valid: true,
          resetToken: 'reset-tok-123',
          email: 'member@example.com',
          message: 'OTP verified successfully.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          message: 'Password updated successfully!',
          tokens: {
            access_token: 'new-access',
            refresh_token: 'new-refresh',
            id_token: 'new-id',
          },
        }),
      }) as any;

    const sent = await sendMobileForgotOtp('member@example.com');
    expect(sent.ok).toBe(true);
    expect(sent.email).toBe('member@example.com');

    const verified = await verifyMobileForgotOtp('member@example.com', '654321');
    expect(verified.ok).toBe(true);
    expect(verified.resetToken).toBe('reset-tok-123');

    const reset = await resetMobilePasswordWithOtp('reset-tok-123', 'NewPass@123');
    expect(reset.ok).toBe(true);
    expect(reset.tokens?.access_token).toBe('new-access');
    expect(reset.tokens?.refresh_token).toBe('new-refresh');
  });
});
