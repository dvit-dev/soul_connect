import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Mail} from 'lucide-react-native';
import {
  AuthAlert,
  AuthButton,
  AuthField,
  AuthLink,
  AuthScreen,
  PasswordStrengthMeter,
} from '../components/auth/AuthUI';
import {useAuth} from '../context/AuthContext';
import {RootStackParamList} from '../navigation/types';
import {
  loginWithPassword,
  resetMobilePasswordWithOtp,
  sendMobileForgotOtp,
  verifyMobileForgotOtp,
} from '../services/api';
import {isStaffRole, primaryRole, rolesFromToken} from '../services/pkce';
import {colors} from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;
const MIN_PASSWORD_LENGTH = 6;

export function ForgotPasswordScreen({navigation, route}: Props) {
  const {signIn} = useAuth();
  const [step, setStep] = useState<'email' | 'otp' | 'password'>('email');
  const [email, setEmail] = useState(route.params?.email || '');
  const [sentTo, setSentTo] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldError, setFieldError] = useState('');
  const [otpError, setOtpError] = useState('');
  const [pwErrors, setPwErrors] = useState<{next?: string; confirm?: string}>({});
  const [formError, setFormError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const confirmRef = useRef<TextInput>(null);

  useEffect(() => {
    if (countdown <= 0) {
      return;
    }
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const sendOtpCode = async (address: string) => {
    setFormError('');
    setInfoMessage('');
    setWorking(true);
    const result = await sendMobileForgotOtp(address);
    setWorking(false);
    if (!result.ok) {
      setFormError(result.message);
      return false;
    }
    setSentTo(result.email || address);
    setCountdown(RESEND_SECONDS);
    return true;
  };

  const onSendOtp = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldError('Enter your email address');
      return;
    }
    if (!EMAIL_RE.test(trimmed)) {
      setFieldError('Enter a valid email address');
      return;
    }
    if (working) {
      return;
    }
    if (await sendOtpCode(trimmed)) {
      setOtp('');
      setOtpError('');
      setStep('otp');
    }
  };

  const onResendOtp = async () => {
    if (countdown > 0 || working || !sentTo) {
      return;
    }
    if (await sendOtpCode(sentTo)) {
      setInfoMessage('A new 6-digit OTP has been sent to your email.');
    }
  };

  const onVerifyOtp = async () => {
    const cleanOtp = otp.replace(/[^\d]/g, '').trim();
    if (cleanOtp.length !== 6) {
      setOtpError('Enter the 6-digit OTP from your email');
      return;
    }
    if (working) {
      return;
    }
    setFormError('');
    setInfoMessage('');
    setWorking(true);
    const result = await verifyMobileForgotOtp(sentTo, cleanOtp);
    setWorking(false);
    if (!result.ok || !result.resetToken) {
      setFormError(result.message);
      return;
    }
    setResetToken(result.resetToken);
    setNewPassword('');
    setConfirmPassword('');
    setPwErrors({});
    setStep('password');
  };

  const onUpdatePasswordAndSignIn = async () => {
    const nextErrors: {next?: string; confirm?: string} = {};
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.next = `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    }
    if (!confirmPassword) {
      nextErrors.confirm = 'Re-enter your new password';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirm = "Passwords don't match";
    }
    setPwErrors(nextErrors);
    if (Object.keys(nextErrors).length || working) {
      return;
    }

    setFormError('');
    setWorking(true);
    try {
      const result = await resetMobilePasswordWithOtp(resetToken, newPassword);
      if (!result.ok) {
        setWorking(false);
        setFormError(result.message);
        return;
      }
      const tokens = result.tokens || (await loginWithPassword(sentTo, newPassword));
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
    } catch (err: any) {
      setWorking(false);
      setFormError(err?.message || 'Could not complete password update and sign-in.');
    }
  };

  const backToLogin = () => navigation.navigate('Login');

  if (step === 'otp') {
    return (
      <AuthScreen
        title="Verify email OTP"
        subtitle={`Enter the 6-digit OTP sent to ${sentTo}`}
        onBack={() => {
          setStep('email');
          setFormError('');
          setInfoMessage('');
        }}
        showLogo={false}
        footer={
          <AuthLink
            muted="Remembered your password?"
            label="Back to sign in"
            onPress={backToLogin}
          />
        }>
        <View style={styles.iconWrap}>
          <View style={styles.iconCircle}>
            <Mail color={colors.plum} size={32} />
          </View>
        </View>
        <Text style={styles.sentText}>
          We emailed a 6-digit OTP to{'\n'}
          <Text style={styles.sentEmail}>{sentTo}</Text>
        </Text>
        <AuthAlert message={formError} />
        <AuthAlert message={infoMessage} tone="success" />
        <AuthField
          first
          label="Mail OTP"
          value={otp}
          onChangeText={value => {
            setOtp(value.replace(/[^\d]/g, '').slice(0, 6));
            setOtpError('');
            setFormError('');
          }}
          error={otpError}
          placeholder="Enter 6-digit OTP"
          keyboardType="number-pad"
          maxLength={6}
          returnKeyType="go"
          onSubmitEditing={onVerifyOtp}
          editable={!working}
          autoFocus
        />
        <AuthButton label="Verify OTP" onPress={onVerifyOtp} loading={working} />
        <AuthButton
          variant="outline"
          label={countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
          onPress={onResendOtp}
          disabled={countdown > 0 || working}
        />
      </AuthScreen>
    );
  }

  if (step === 'password') {
    return (
      <AuthScreen
        title="Update password"
        subtitle={`Set a new password for ${sentTo}`}
        onBack={() => {
          setStep('otp');
          setFormError('');
        }}
        showLogo={false}
        footer={
          <AuthLink
            muted="Remembered your password?"
            label="Back to sign in"
            onPress={backToLogin}
          />
        }>
        <AuthAlert tone="success" message="Email OTP verified. Enter your new password to sign in." />
        <AuthAlert message={formError} />
        <AuthField
          first
          label="New password"
          value={newPassword}
          onChangeText={value => {
            setNewPassword(value);
            setPwErrors(e => ({...e, next: undefined}));
            setFormError('');
          }}
          error={pwErrors.next}
          password
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          editable={!working}
          autoFocus
        />
        <PasswordStrengthMeter password={newPassword} minLength={MIN_PASSWORD_LENGTH} />
        <AuthField
          ref={confirmRef}
          label="Confirm new password"
          value={confirmPassword}
          onChangeText={value => {
            setConfirmPassword(value);
            setPwErrors(e => ({...e, confirm: undefined}));
            setFormError('');
          }}
          error={pwErrors.confirm}
          password
          placeholder="Re-enter new password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={onUpdatePasswordAndSignIn}
          editable={!working}
        />
        <AuthButton
          label="Update password & Sign In"
          onPress={onUpdatePasswordAndSignIn}
          loading={working}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Forgot password?"
      subtitle="Enter your registered email and we'll send a 6-digit OTP to update your password."
      onBack={() => navigation.goBack()}
      footer={<AuthLink muted="Remembered it?" label="Back to sign in" onPress={backToLogin} />}>
      <AuthAlert message={formError} />
      <AuthField
        first
        label="Email address"
        value={email}
        onChangeText={value => {
          setEmail(value);
          setFieldError('');
          setFormError('');
        }}
        error={fieldError}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={onSendOtp}
        editable={!working}
        autoFocus={!email}
      />
      <AuthButton label="Send OTP" onPress={onSendOtp} loading={working} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  iconWrap: {alignItems: 'center', marginBottom: 14},
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.plumLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentText: {color: colors.ink60, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 16},
  sentEmail: {color: colors.ink, fontWeight: '700'},
});
