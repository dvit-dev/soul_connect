import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {CheckCircle2} from 'lucide-react-native';
import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthScreen,
  PasswordStrengthMeter,
} from '../../components/auth/AuthUI';
import {useAuth} from '../../context/AuthContext';
import {RootStackParamList} from '../../navigation/types';
import {loginWithPassword, updatePassword} from '../../services/api';
import {tokenExpired} from '../../services/pkce';
import {colors, radii} from '../../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

const MIN_LENGTH = 6;

export function ChangePasswordScreen({navigation}: Props) {
  const {token, keycloakId, profile, sessionInfo, signIn, refreshCurrentToken} = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [logoutOtherSessions, setLogoutOtherSessions] = useState(true);
  const [errors, setErrors] = useState<{current?: string; next?: string; confirm?: string}>({});
  const [formError, setFormError] = useState('');
  const [working, setWorking] = useState(false);
  const [done, setDone] = useState(false);
  const [doneMessage, setDoneMessage] = useState('');

  const nextRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);
  const accountEmail = profile?.email || sessionInfo?.user?.email || '';
  const accountUsername = sessionInfo?.user?.username || '';
  const resolvedKeycloakId = keycloakId || profile?.keycloakId || sessionInfo?.user?.keycloakId || '';

  const onSubmit = async () => {
    const nextErrors: {current?: string; next?: string; confirm?: string} = {};
    if (!currentPassword) {
      nextErrors.current = 'Enter your current password';
    }
    if (newPassword.length < MIN_LENGTH) {
      nextErrors.next = `Use at least ${MIN_LENGTH} characters`;
    } else if (newPassword === currentPassword) {
      nextErrors.next = 'New password must be different from your current password';
    }
    if (!confirm) {
      nextErrors.confirm = 'Re-enter your new password';
    } else if (confirm !== newPassword) {
      nextErrors.confirm = "Passwords don't match";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || working) {
      return;
    }

    setFormError('');
    setWorking(true);
    try {
      let activeToken = token;
      if (!activeToken || tokenExpired(activeToken)) {
        activeToken = (await refreshCurrentToken()) || activeToken;
      }
      if (!activeToken && !accountEmail && !resolvedKeycloakId) {
        setWorking(false);
        setFormError('Your login session expired. Please sign in again.');
        return;
      }

      const result = await updatePassword(activeToken, {
        currentPassword,
        newPassword,
        email: accountEmail || undefined,
        username: accountUsername || undefined,
        keycloakId: resolvedKeycloakId || undefined,
        temporary: false,
        logoutOtherSessions,
      });

      if (!result.ok) {
        setWorking(false);
        setFormError(result.message);
        return;
      }

      if (result.tokens) {
        await signIn({
          accessToken: result.tokens.access_token,
          refreshToken: result.tokens.refresh_token,
          idToken: result.tokens.id_token,
        });
      } else if (logoutOtherSessions && (accountEmail || accountUsername)) {
        try {
          const freshTokens = await loginWithPassword(accountEmail || accountUsername, newPassword);
          await signIn({
            accessToken: freshTokens.access_token,
            refreshToken: freshTokens.refresh_token,
            idToken: freshTokens.id_token,
          });
        } catch {
          // Password was already updated cleanly; keep success view even if silent re-login fails.
        }
      }

      setWorking(false);
      setDoneMessage(result.message);
      setDone(true);
    } catch (err: any) {
      setWorking(false);
      setFormError(err?.message || 'Could not update password.');
    }
  };

  if (done) {
    return (
      <AuthScreen
        title="Password updated"
        subtitle={doneMessage || 'Your password has been changed successfully.'}
        showLogo={false}
        onBack={() => navigation.goBack()}>
        <View style={styles.iconWrap}>
          <CheckCircle2 color={colors.sage} size={56} />
        </View>
        <Text style={styles.doneText}>
          {logoutOtherSessions
            ? 'Your password was updated and other active sessions were signed out.'
            : 'Your password was updated.'}
        </Text>
        <AuthButton label="Done" onPress={() => navigation.goBack()} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Change password"
      subtitle={accountEmail ? `For ${accountEmail}` : 'Verify your current password to set a new one.'}
      showLogo={false}
      onBack={() => navigation.goBack()}>
      <AuthAlert message={formError} />
      <AuthField
        first
        label="Current password"
        value={currentPassword}
        onChangeText={value => {
          setCurrentPassword(value);
          setErrors(e => ({...e, current: undefined}));
          setFormError('');
        }}
        error={errors.current}
        password
        placeholder="Enter current password"
        autoComplete="password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => nextRef.current?.focus()}
        editable={!working}
      />
      <AuthField
        ref={nextRef}
        label="New password"
        value={newPassword}
        onChangeText={value => {
          setNewPassword(value);
          setErrors(e => ({...e, next: undefined}));
        }}
        error={errors.next}
        password
        placeholder={`At least ${MIN_LENGTH} characters`}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        editable={!working}
      />
      <PasswordStrengthMeter password={newPassword} minLength={MIN_LENGTH} />
      <AuthField
        ref={confirmRef}
        label="Confirm new password"
        value={confirm}
        onChangeText={value => {
          setConfirm(value);
          setErrors(e => ({...e, confirm: undefined}));
        }}
        error={errors.confirm}
        password
        placeholder="Re-enter new password"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        editable={!working}
      />
      <Pressable
        onPress={() => setLogoutOtherSessions(value => !value)}
        style={styles.switchRow}
        accessibilityRole="switch"
        accessibilityState={{checked: logoutOtherSessions}}>
        <View style={styles.switchCopy}>
          <Text style={styles.switchTitle}>Sign out other sessions</Text>
          <Text style={styles.switchSub}>Revoke other active devices after updating password</Text>
        </View>
        <Switch
          value={logoutOtherSessions}
          onValueChange={setLogoutOtherSessions}
          trackColor={{false: '#CBD5E1', true: colors.plumLight}}
          thumbColor={logoutOtherSessions ? colors.plum : '#F8FAFC'}
        />
      </Pressable>
      <AuthButton label="Update password" onPress={onSubmit} loading={working} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  iconWrap: {alignItems: 'center', marginBottom: 12},
  doneText: {color: colors.ink60, fontSize: 15, lineHeight: 22, textAlign: 'center'},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    padding: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 12,
  },
  switchCopy: {flex: 1},
  switchTitle: {color: colors.ink, fontSize: 14, fontWeight: '700'},
  switchSub: {color: colors.ink40, fontSize: 12, marginTop: 2},
});
