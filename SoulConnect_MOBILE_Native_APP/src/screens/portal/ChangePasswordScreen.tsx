import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Switch, Text, TextInput, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {CheckCircle2} from 'lucide-react-native';
import {AuthAlert, AuthButton, AuthField, AuthScreen, authStyles} from '../../components/auth/AuthUI';
import {useAuth} from '../../context/AuthContext';
import {RootStackParamList} from '../../navigation/types';
import {updatePassword} from '../../services/api';
import {colors, radii} from '../../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

const MIN_LENGTH = 6;

function strengthOf(password: string): {score: 0 | 1 | 2 | 3; label: string} {
  if (!password) {
    return {score: 0, label: ''};
  }
  let points = 0;
  if (password.length >= 8) {
    points += 1;
  }
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) {
    points += 1;
  }
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) {
    points += 1;
  }
  if (password.length < MIN_LENGTH) {
    return {score: 1, label: 'Too short'};
  }
  return points >= 3 ? {score: 3, label: 'Strong'} : points >= 1 ? {score: 2, label: 'Good'} : {score: 1, label: 'Weak'};
}

const STRENGTH_COLORS = [colors.borderSoft, colors.danger, colors.amber, colors.sage];

export function ChangePasswordScreen({navigation}: Props) {
  const {token, profile, sessionInfo} = useAuth();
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
  const strength = strengthOf(newPassword);
  const accountEmail = profile?.email || sessionInfo?.user?.email || '';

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
    if (!token) {
      setFormError('Your login session expired. Please sign in again.');
      return;
    }
    setFormError('');
    setWorking(true);
    const result = await updatePassword(token, {
      currentPassword,
      newPassword,
      logoutOtherSessions,
    });
    setWorking(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setDoneMessage(result.message);
    setDone(true);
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
      {newPassword ? (
        <View style={styles.meterRow}>
          {[1, 2, 3].map(i => (
            <View
              key={i}
              style={[styles.meterBar, {backgroundColor: i <= strength.score ? STRENGTH_COLORS[strength.score] : colors.borderSoft}]}
            />
          ))}
          <Text style={[styles.meterLabel, {color: STRENGTH_COLORS[strength.score]}]}>{strength.label}</Text>
        </View>
      ) : (
        <Text style={authStyles.hint}>Tip: mix upper and lower case, numbers and symbols.</Text>
      )}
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
  meterRow: {flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6},
  meterBar: {flex: 1, height: 4, borderRadius: radii.pill},
  meterLabel: {fontSize: 12, fontWeight: '700', marginLeft: 6, minWidth: 60, textAlign: 'right'},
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
