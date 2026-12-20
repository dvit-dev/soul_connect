import React, {useRef, useState} from 'react';
import {Pressable, Text, TextInput} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthLink,
  AuthScreen,
  PasswordStrengthMeter,
  authStyles,
} from '../components/auth/AuthUI';
import {useAuth} from '../context/AuthContext';
import {RootStackParamList} from '../navigation/types';
import {LoginRequiredActionError, loginWithPassword, updatePassword} from '../services/api';
import {isStaffRole, primaryRole, rolesFromToken} from '../services/pkce';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

export function LoginScreen({navigation, route}: Props) {
  const {signIn} = useAuth();
  const [email, setEmail] = useState(route.params?.email || '');
  const [password, setPassword] = useState(route.params?.temporaryPassword || '');
  const [errors, setErrors] = useState<{email?: string; password?: string}>({});
  const [formError, setFormError] = useState('');
  const [working, setWorking] = useState(false);

  const [mode, setMode] = useState<'login' | 'fresh-password'>('login');
  const [pendingHint, setPendingHint] = useState<{email?: string; username?: string} | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [freshErrors, setFreshErrors] = useState<{next?: string; confirm?: string}>({});

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const finishLogin = async (tokens: {
    access_token: string;
    refresh_token: string;
    id_token?: string;
  }) => {
    await signIn({
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      idToken: tokens.id_token,
    });
    const role = primaryRole(rolesFromToken(tokens.access_token));
    navigation.reset({
      index: 0,
      routes: [{name: isStaffRole(role) ? 'StaffApp' : 'CustomerApp'}],
    });
  };

  const validateLogin = () => {
    const next: {email?: string; password?: string} = {};
    if (!email.trim()) {
      next.email = 'Enter your email address or username';
    }
    if (!password) {
      next.password = 'Enter your password';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmitLogin = async () => {
    setFormError('');
    if (working || !validateLogin()) {
      return;
    }
    setWorking(true);
    try {
      const tokens = await loginWithPassword(email.trim(), password);
      await finishLogin(tokens);
    } catch (err: any) {
      setWorking(false);
      if (err instanceof LoginRequiredActionError && err.requiresPasswordUpdate) {
        setPendingHint({email: err.email, username: err.username});
        setNewPassword('');
        setConfirmPassword('');
        setFreshErrors({});
        setFormError('');
        setMode('fresh-password');
        return;
      }
      setFormError(err?.message || 'Sign-in failed');
    }
  };

  const onSubmitFreshPassword = async () => {
    const nextErrors: {next?: string; confirm?: string} = {};
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.next = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    } else if (newPassword === password) {
      nextErrors.next = 'New password must be different from your temporary password';
    }
    if (!confirmPassword) {
      nextErrors.confirm = 'Re-enter your new password';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirm = "Passwords don't match";
    }
    setFreshErrors(nextErrors);
    if (Object.keys(nextErrors).length || working) {
      return;
    }

    setFormError('');
    setWorking(true);
    try {
      const identifier = pendingHint?.email || pendingHint?.username || email.trim();
      const result = await updatePassword(null, {
        email: pendingHint?.email || (EMAIL_RE.test(email.trim()) ? email.trim() : undefined),
        username: pendingHint?.username || (!EMAIL_RE.test(email.trim()) ? email.trim() : undefined),
        currentPassword: password,
        newPassword,
        temporary: false,
        logoutOtherSessions: false,
      });
      if (!result.ok) {
        setWorking(false);
        const msg =
          result.status === 400 && /current password is incorrect/i.test(result.message)
            ? 'Server could not verify the temporary password (make sure the updated backend is deployed to api.soulconect.com, or reset via email below).'
            : result.message;
        setFormError(msg);
        return;
      }
      const tokens = result.tokens || (await loginWithPassword(identifier, newPassword));
      await finishLogin(tokens);
    } catch (err: any) {
      setWorking(false);
      setFormError(err?.message || 'Could not update password. Please try again.');
    }
  };

  if (mode === 'fresh-password') {
    const displayAccount = pendingHint?.email || email.trim();
    return (
      <AuthScreen
        title="Set fresh password"
        subtitle="Your account has a temporary password from registration. Choose a permanent password to continue."
        onBack={() => {
          setMode('login');
          setFormError('');
        }}
        backLabel="Back to sign in"
        footer={
          EMAIL_RE.test(displayAccount) ? (
            <AuthLink
              muted="Having trouble updating?"
              label="Reset via email"
              onPress={() => navigation.navigate('ForgotPassword', {email: displayAccount})}
            />
          ) : undefined
        }>
        <AuthAlert
          tone="info"
          message={`Updating password for ${displayAccount}`}
        />
        <AuthAlert message={formError} />
        <AuthField
          first
          label="New password"
          value={newPassword}
          onChangeText={value => {
            setNewPassword(value);
            setFreshErrors(e => ({...e, next: undefined}));
            setFormError('');
          }}
          error={freshErrors.next}
          password
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          editable={!working}
        />
        <PasswordStrengthMeter password={newPassword} minLength={MIN_PASSWORD_LENGTH} />
        <AuthField
          ref={confirmRef}
          label="Confirm new password"
          value={confirmPassword}
          onChangeText={value => {
            setConfirmPassword(value);
            setFreshErrors(e => ({...e, confirm: undefined}));
            setFormError('');
          }}
          error={freshErrors.confirm}
          password
          placeholder="Re-enter new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={onSubmitFreshPassword}
          editable={!working}
        />
        <AuthButton label="Update password & Sign In" onPress={onSubmitFreshPassword} loading={working} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to continue your journey"
      onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      footer={
        <AuthLink
          muted="New to Soul Connect?"
          label="Create a free profile"
          onPress={() => navigation.replace('Register')}
        />
      }>
      {route.params?.isNewRegistration ? (
        <AuthAlert
          tone="info"
          message="Profile created! Sign in with the temporary password sent to your email to set a fresh password."
        />
      ) : null}
      <AuthAlert message={formError} />
      <AuthField
        first
        label="Email or username"
        value={email}
        onChangeText={value => {
          setEmail(value);
          setErrors(e => ({...e, email: undefined}));
        }}
        error={errors.email}
        placeholder="you@example.com or username"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!working}
      />
      <AuthField
        ref={passwordRef}
        label="Password"
        labelAccessory={
          <Pressable
            hitSlop={8}
            onPress={() =>
              navigation.navigate('ForgotPassword', {
                email: EMAIL_RE.test(email.trim()) ? email.trim() : undefined,
              })
            }>
            <Text style={authStyles.smallLink}>Forgot password?</Text>
          </Pressable>
        }
        value={password}
        onChangeText={value => {
          setPassword(value);
          setErrors(e => ({...e, password: undefined}));
        }}
        error={errors.password}
        password
        placeholder="Your password or temporary password"
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmitLogin}
        editable={!working}
      />
      <AuthButton label="Sign In" onPress={onSubmitLogin} loading={working} />
    </AuthScreen>
  );
}
