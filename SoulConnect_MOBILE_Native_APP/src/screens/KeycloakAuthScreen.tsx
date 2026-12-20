import React, {useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
import {KEYCLOAK_CLIENT_ID, KEYCLOAK_REDIRECT_URI, WEB_ORIGIN, keycloakBase} from '../config/env';
import {AuthAlert, AuthButton} from '../components/auth/AuthUI';
import {useAuth} from '../context/AuthContext';
import {RootStackParamList} from '../navigation/types';
import {exchangeKeycloakCode} from '../services/api';
import {createPkcePair, isStaffRole, primaryRole, rolesFromToken} from '../services/pkce';
import {queryParam} from '../services/query';
import {colors} from '../theme/colors';

type Props = NativeStackScreenProps<RootStackParamList, 'KeycloakAuth'>;

export function KeycloakAuthScreen({navigation, route}: Props) {
  const {signIn} = useAuth();
  const loginHint = route.params?.loginHint?.trim();
  const kcAction = route.params?.kcAction;
  const headerTitle =
    route.params?.title || (kcAction === 'UPDATE_PASSWORD' ? 'Update password' : 'Keycloak Sign In');

  const [attempt, setAttempt] = useState(0);
  const pkce = useMemo(() => {
    void attempt;
    return createPkcePair();
  }, [attempt]);

  const authUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.append('client_id', KEYCLOAK_CLIENT_ID);
    params.append('redirect_uri', KEYCLOAK_REDIRECT_URI);
    params.append('response_type', 'code');
    params.append('scope', 'openid profile email offline_access');
    params.append('code_challenge', pkce.challenge);
    params.append('code_challenge_method', 'S256');
    if (loginHint) {
      params.append('login_hint', loginHint);
    }
    if (kcAction) {
      params.append('kc_action', kcAction);
    }
    return `${keycloakBase}/auth?${params.toString()}`;
  }, [pkce.challenge, loginHint, kcAction]);

  const handledRef = useRef(false);
  const [exchanging, setExchanging] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const handleRedirectUrl = async (url: string): Promise<boolean> => {
    if (!url || !url.startsWith(WEB_ORIGIN)) {
      return false;
    }
    const code = queryParam(url, 'code');
    const kcError = queryParam(url, 'error');
    const kcErrorDesc = queryParam(url, 'error_description');
    if (!code && !kcError) {
      return false;
    }
    if (handledRef.current) {
      return true;
    }
    handledRef.current = true;

    if (kcError) {
      if (kcError === 'access_denied') {
        navigation.goBack();
        return true;
      }
      setErrorMessage(kcErrorDesc || `Keycloak authentication failed (${kcError}).`);
      return true;
    }

    setExchanging(true);
    setErrorMessage('');
    try {
      const tokens = await exchangeKeycloakCode(code, pkce.verifier);
      await signIn({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        idToken: tokens.id_token,
      });
      if (kcAction === 'UPDATE_PASSWORD' && navigation.canGoBack()) {
        navigation.goBack();
        return true;
      }
      const role = primaryRole(rolesFromToken(tokens.access_token));
      navigation.reset({
        index: 0,
        routes: [{name: isStaffRole(role) ? 'StaffApp' : 'CustomerApp'}],
      });
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not complete Keycloak sign-in.');
      setExchanging(false);
    }
    return true;
  };

  const retry = () => {
    handledRef.current = false;
    setErrorMessage('');
    setExchanging(false);
    setPageLoading(true);
    setAttempt(a => a + 1);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>←  Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
        <View style={styles.headerSpacer} />
      </View>

      {errorMessage ? (
        <View style={styles.errorBox}>
          <AuthAlert message={errorMessage} />
          <AuthButton label="Try again" onPress={retry} />
          <AuthButton label="Back to sign in" variant="outline" onPress={() => navigation.goBack()} />
        </View>
      ) : exchanging ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.plum} size="large" />
          <Text style={styles.statusText}>Completing sign-in…</Text>
        </View>
      ) : (
        <View style={styles.webWrap}>
          <WebView
            key={attempt}
            source={{uri: authUrl}}
            incognito={kcAction !== 'UPDATE_PASSWORD'}
            sharedCookiesEnabled={kcAction === 'UPDATE_PASSWORD'}
            onLoadStart={() => setPageLoading(true)}
            onLoadEnd={() => setPageLoading(false)}
            onShouldStartLoadWithRequest={request => {
              if (request.url.startsWith(WEB_ORIGIN) && (request.url.includes('code=') || request.url.includes('error='))) {
                handleRedirectUrl(request.url);
                return false;
              }
              return true;
            }}
            onNavigationStateChange={state => {
              if (state.url) {
                handleRedirectUrl(state.url);
              }
            }}
            onError={event => {
              setPageLoading(false);
              setErrorMessage(event.nativeEvent?.description || 'Unable to reach Keycloak login.');
            }}
          />
          {pageLoading ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator color={colors.plum} size="large" />
            </View>
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.white},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    backgroundColor: colors.white,
  },
  backText: {color: colors.plum, fontSize: 15, fontWeight: '700'},
  headerTitle: {color: colors.ink, fontSize: 16, fontWeight: '700'},
  headerSpacer: {width: 52},
  webWrap: {flex: 1},
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12},
  statusText: {color: colors.ink60, fontSize: 15, fontWeight: '600'},
  errorBox: {flex: 1, padding: 24, justifyContent: 'center'},
});
