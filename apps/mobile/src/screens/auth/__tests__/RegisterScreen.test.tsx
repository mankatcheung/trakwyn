import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import '../../../i18n';

jest.mock('../../../auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../../../theme/ThemeContext', () => ({ useTheme: jest.fn() }));
import { useRouter } from 'expo-router';
import { useAuth } from '../../../auth/AuthContext';
import { RegisterScreen } from '../RegisterScreen';
import { useTheme } from '../../../theme/ThemeContext';
import { lightColors } from '../../../theme/colors';

const mockedUseAuth = jest.mocked(useAuth);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUseTheme = jest.mocked(useTheme);

function renderScreen(push = jest.fn()) {
  mockedUseRouter.mockReturnValue({ push } as never);
  return render(<RegisterScreen />);
}

describe('RegisterScreen', () => {
  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
  });

  it('submits email and password to register', async () => {
    const register = jest.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register,
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId } = await renderScreen();

    await fireEvent.changeText(getByTestId('register-email-input'), 'user@example.com');
    await fireEvent.changeText(getByTestId('register-password-input'), 'password123');
    await fireEvent.press(getByTestId('register-submit-button'));

    await waitFor(() => expect(register).toHaveBeenCalledWith('user@example.com', 'password123'));
  });

  it('has no confirm-password field (JEF-520)', async () => {
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { queryByTestId, queryByText } = await renderScreen();

    expect(queryByTestId('register-confirm-password-input')).toBeNull();
    expect(queryByText('Confirm password')).toBeNull();
  });

  it('says the plan is free with no card (JEF-520)', async () => {
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { findByText } = await renderScreen();

    await findByText('Free plan · No credit card');
  });

  it('lists the OAuth buttons before the email field, split by an "or" divider (JEF-520)', async () => {
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId, getByText, toJSON } = await renderScreen();
    const order = JSON.stringify(toJSON());

    expect(getByText('or sign up with email')).toBeTruthy();
    expect(order.indexOf('oauth-google-button')).toBeLessThan(
      order.indexOf('or sign up with email'),
    );
    expect(order.indexOf('or sign up with email')).toBeLessThan(
      order.indexOf('register-email-input'),
    );
    expect(getByTestId('oauth-github-button')).toBeTruthy();
  });

  it('toggles the password between hidden and visible (JEF-520)', async () => {
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId, getByText } = await renderScreen();

    expect(getByTestId('register-password-input').props.secureTextEntry).toBe(true);
    await fireEvent.press(getByTestId('register-show-password'));
    expect(getByTestId('register-password-input').props.secureTextEntry).toBe(false);
    getByText('Hide');
  });

  it('shows a validation error instead of calling register when the email is invalid', async () => {
    const register = jest.fn();
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register,
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId, findByText } = await renderScreen();

    await fireEvent.changeText(getByTestId('register-email-input'), 'not-an-email');
    await fireEvent.changeText(getByTestId('register-password-input'), 'password123');
    await fireEvent.press(getByTestId('register-submit-button'));

    await findByText('Enter a valid email address');
    expect(register).not.toHaveBeenCalled();
  });

  it('goes back to the Login it came from when the sign in link is pressed (JEF-750)', async () => {
    const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    // By testID rather than by its label: the Maestro flows in .maestro/ tap
    // this link by that id, so a rename has to fail here first (JEF-300, R-5).
    mockedUseRouter.mockReturnValue(router as never);
    const { getByTestId } = await render(<RegisterScreen />);

    await fireEvent.press(getByTestId('register-login-link'));

    expect(router.back).toHaveBeenCalled();
    // Pushing /login stacked a second Login on top of the first.
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('starts the Google OAuth flow when its button is pressed', async () => {
    const loginWithOAuth = jest.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth,
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId, findByText } = await renderScreen();

    await findByText('Google');
    await fireEvent.press(getByTestId('oauth-google-button'));

    await waitFor(() => expect(loginWithOAuth).toHaveBeenCalledWith('google'));
  });

  it('starts the GitHub OAuth flow when its button is pressed', async () => {
    const loginWithOAuth = jest.fn().mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      login: jest.fn(),
      loginWithTotp: jest.fn(),
      loginWithOAuth,
      register: jest.fn(),
      logout: jest.fn(),
      isLoading: false,
      isAuthenticated: false,
      sessionExpired: false,
      reauthenticate: jest.fn(),
      reauthenticateWithProvider: jest.fn(),
      verifyStepUpCode: jest.fn(),
    });

    const { getByTestId, findByText } = await renderScreen();

    await findByText('GitHub');
    await fireEvent.press(getByTestId('oauth-github-button'));

    await waitFor(() => expect(loginWithOAuth).toHaveBeenCalledWith('github'));
  });
});
