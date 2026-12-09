import React from 'react';
import { AppState } from 'react-native';
import { act, cleanup, render } from '@testing-library/react-native';

jest.mock('../../src/auth/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('../../src/theme/ThemeContext', () => ({ useTheme: jest.fn() }));
jest.mock('expo-router', () => {
  const Stack = ({ children }: { children?: React.ReactNode }) => children;
  Stack.Screen = () => null;
  Stack.Protected = ({ guard, children }: { guard: boolean; children?: React.ReactNode }) =>
    guard ? children : null;
  return { Stack, useRouter: jest.fn(), usePathname: jest.fn() };
});

import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '../../src/auth/AuthContext';
import { RootNavigator } from '../_layout';
import { useTheme } from '../../src/theme/ThemeContext';
import { lightColors } from '../../src/theme/colors';
import { RESUME_RESET_AFTER_MS } from '../../src/constants';

const mockedUseAuth = jest.mocked(useAuth);
const mockedUseRouter = jest.mocked(useRouter);
const mockedUsePathname = jest.mocked(usePathname);
const mockedUseTheme = jest.mocked(useTheme);

type AuthState = ReturnType<typeof useAuth>;

function authState(overrides: Partial<AuthState> = {}): AuthState {
  return {
    isLoading: false,
    isAuthenticated: false,
    sessionExpired: false,
    login: jest.fn(),
    loginWithTotp: jest.fn(),
    loginWithOAuth: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    reauthenticate: jest.fn(),
    reauthenticateWithProvider: jest.fn(),
    verifyStepUpCode: jest.fn(),
    ...overrides,
  };
}

describe('RootNavigator returning to the foreground', () => {
  const replace = jest.fn();
  let changeListener: ((state: 'active' | 'background' | 'inactive') => void) | undefined;
  let originalAddEventListener: typeof AppState.addEventListener;

  beforeEach(() => {
    mockedUseTheme.mockReturnValue({
      mode: 'light',
      resolvedScheme: 'light',
      colors: lightColors,
      setMode: jest.fn(),
    } as never);
    jest.clearAllMocks();
    mockedUseRouter.mockReturnValue({ replace } as never);
    mockedUsePathname.mockReturnValue('/');

    changeListener = undefined;
    originalAddEventListener = AppState.addEventListener;
    AppState.addEventListener = ((event: string, listener: never) => {
      if (event === 'change') changeListener = listener;
      return { remove: jest.fn() };
    }) as typeof AppState.addEventListener;
  });

  afterEach(() => {
    AppState.addEventListener = originalAddEventListener;
    // Unmount so a mount-time redirect effect's pending setTimeout doesn't
    // fire asynchronously into a later test.
    cleanup();
  });

  function emitAppStateChange(nextState: 'active' | 'background' | 'inactive') {
    changeListener?.(nextState);
  }

  // Goes to the background, waits `awayMs` on a mocked clock, and comes back.
  function leaveAndReturn(awayMs: number) {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    act(() => {
      emitAppStateChange('inactive');
      emitAppStateChange('background');
    });
    now.mockReturnValue(1_000_000 + awayMs);
    act(() => {
      emitAppStateChange('active');
    });
    now.mockRestore();
  }

  it('resets to the dashboard tab after a long time in the background', async () => {
    mockedUseAuth.mockReturnValue(authState({ isAuthenticated: true }));
    mockedUsePathname.mockReturnValue('/conversations');
    await render(<RootNavigator />);
    // Mounting already-authenticated triggers the initial-resolution redirect
    // (see _layout.test.tsx) — clear it so only the foreground transition below is asserted.
    replace.mockClear();

    leaveAndReturn(RESUME_RESET_AFTER_MS);

    expect(replace).toHaveBeenCalledWith('/(tabs)/(home)');
  });

  // JEF-750: every return reset the tab, so a quick look at another app lost
  // the screen the user was on.
  it('keeps the current screen after a short time in the background', async () => {
    mockedUseAuth.mockReturnValue(authState({ isAuthenticated: true }));
    mockedUsePathname.mockReturnValue('/applications/app-1');
    await render(<RootNavigator />);
    replace.mockClear();

    leaveAndReturn(RESUME_RESET_AFTER_MS - 1);

    expect(replace).not.toHaveBeenCalled();
  });

  // JEF-750: Control Center, a permission prompt or Face ID make the app
  // inactive without backgrounding it, and coming back from them reset the tab.
  it('keeps the current screen after inactive and back, however long it took', async () => {
    mockedUseAuth.mockReturnValue(authState({ isAuthenticated: true }));
    mockedUsePathname.mockReturnValue('/applications/app-1');
    await render(<RootNavigator />);
    replace.mockClear();

    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    act(() => {
      emitAppStateChange('inactive');
    });
    now.mockReturnValue(1_000_000 + RESUME_RESET_AFTER_MS * 2);
    act(() => {
      emitAppStateChange('active');
    });
    now.mockRestore();

    expect(replace).not.toHaveBeenCalled();
  });

  it('does nothing while merely transitioning to inactive (e.g. a system dialog)', async () => {
    mockedUseAuth.mockReturnValue(authState({ isAuthenticated: true }));
    mockedUsePathname.mockReturnValue('/conversations');
    await render(<RootNavigator />);
    replace.mockClear();

    act(() => {
      emitAppStateChange('inactive');
    });

    expect(replace).not.toHaveBeenCalled();
  });

  it('does not reset the tab when the app resumes while signed out', async () => {
    mockedUseAuth.mockReturnValue(authState({ isAuthenticated: false }));
    mockedUsePathname.mockReturnValue('/login');
    await render(<RootNavigator />);
    replace.mockClear();

    leaveAndReturn(RESUME_RESET_AFTER_MS);

    expect(replace).not.toHaveBeenCalled();
  });
});
