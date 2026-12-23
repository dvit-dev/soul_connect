import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {Laptop, RefreshCw, ShieldCheck} from 'lucide-react-native';
import {AuthAlert, AuthButton} from '../../components/auth/AuthUI';
import {Screen} from '../../components/ui/Screen';
import {useAuth} from '../../context/AuthContext';
import {resetToHome} from '../../navigation/resetToHome';
import {RootStackParamList} from '../../navigation/types';
import {
  ActiveSessionItem,
  fetchActiveSessions,
  fetchOidcUserInfo,
  revokeAllUserSessions,
} from '../../services/api';
import {colors, radii} from '../../theme/colors';
import {centered, maxWidths, useResponsive} from '../../theme/responsive';

type Props = NativeStackScreenProps<RootStackParamList, 'LoginSessions'>;

function formatEpoch(epoch?: number): string {
  if (!epoch) {
    return '—';
  }
  const ms = epoch > 1e12 ? epoch : epoch * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

export function LoginSessionsScreen({navigation}: Props) {
  const {
    token,
    keycloakId,
    sessionInfo,
    refreshSessionStatus,
    refreshCurrentToken,
    signOut,
  } = useAuth();
  const r = useResponsive();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState<'refresh' | 'revoke' | 'logoutAll' | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [oidcInfo, setOidcInfo] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(
    async (isPull = false) => {
      if (!token) {
        setLoading(false);
        return;
      }
      if (isPull) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const latestSession = await refreshSessionStatus();
        const resolvedId = keycloakId || latestSession?.user?.keycloakId || '';
        const [userInfoRes, sessionsRes] = await Promise.all([
          fetchOidcUserInfo(token),
          resolvedId
            ? fetchActiveSessions(token, resolvedId)
            : Promise.resolve({ok: false, sessions: [], sessionCount: 0, message: undefined}),
        ]);
        if (userInfoRes.ok && userInfoRes.data) {
          setOidcInfo(userInfoRes.data);
        }
        if (sessionsRes.ok) {
          setSessions(sessionsRes.sessions);
        } else if (sessionsRes.message) {
          setError(sessionsRes.message);
        }
      } catch (err: any) {
        setError(err?.message || 'Could not load session details.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, keycloakId, refreshSessionStatus],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefreshToken = async () => {
    if (busyAction) {
      return;
    }
    setError('');
    setNotice('');
    setBusyAction('refresh');
    try {
      const nextToken = await refreshCurrentToken();
      if (!nextToken) {
        setError('No refresh token available. Please sign in again.');
        return;
      }
      setNotice('Access token and login session refreshed.');
      await loadData(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to refresh session.');
    } finally {
      setBusyAction(null);
    }
  };

  const onRevokeAll = () => {
    const targetId = keycloakId || sessionInfo?.user?.keycloakId;
    if (!token || !targetId) {
      setError('Missing Keycloak user ID for this session.');
      return;
    }
    Alert.alert(
      'Revoke all sessions',
      'This will sign out all devices including this one. Continue?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Revoke all',
          style: 'destructive',
          onPress: async () => {
            setBusyAction('revoke');
            const res = await revokeAllUserSessions(token, targetId);
            setBusyAction(null);
            if (!res.ok) {
              setError(res.message);
              return;
            }
            await signOut({allSessions: false});
            resetToHome(navigation);
          },
        },
      ],
    );
  };

  const onLogoutAllDevices = () => {
    Alert.alert(
      'Log out all devices',
      'This invalidates your current refresh token and revokes all active Keycloak sessions. Continue?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Log out everywhere',
          style: 'destructive',
          onPress: async () => {
            setBusyAction('logoutAll');
            await signOut({allSessions: true});
            setBusyAction(null);
            resetToHome(navigation);
          },
        },
      ],
    );
  };

  const currentUser = sessionInfo?.user;
  const sessionMeta = sessionInfo?.session;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, {padding: r.gutter}, centered(maxWidths.reading)]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={colors.plum} />}>
        <AuthAlert message={error} />
        <AuthAlert message={notice} tone="success" />

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.iconWrap}>
              <ShieldCheck color={colors.plum} size={20} />
            </View>
            <View style={styles.headCopy}>
              <Text style={styles.cardTitle}>Current login session</Text>
              <Text style={styles.cardSub}>
                {sessionInfo?.active ? 'Active & verified' : 'Checking status'}
              </Text>
            </View>
            <View style={[styles.badge, sessionInfo?.active ? styles.badgeActive : styles.badgeIdle]}>
              <Text style={[styles.badgeText, sessionInfo?.active ? styles.badgeTextActive : styles.badgeTextIdle]}>
                {sessionInfo?.active ? 'Active' : 'Offline'}
              </Text>
            </View>
          </View>

          <Row label="Account" value={oidcInfo?.email || currentUser?.email || currentUser?.username || '—'} />
          <Row label="Name" value={oidcInfo?.name || currentUser?.name || '—'} />
          <Row label="Role" value={String(currentUser?.primaryRole || 'customer').replace(/_g/g, ' ')} />
          <Row label="Session ID" value={sessionMeta?.sessionState || '—'} mono />
          <Row label="Issued at" value={formatEpoch(sessionMeta?.issuedAt)} />
          <Row label="Expires at" value={formatEpoch(sessionMeta?.expiresAt)} />
          <Row
            label="Remaining"
            value={
              sessionMeta?.expiresInSeconds != null
                ? `${Math.max(0, Math.round(sessionMeta.expiresInSeconds))}s`
                : '—'
            }
          />

          <View style={styles.actions}>
            <AuthButton
              label="Refresh access token"
              onPress={onRefreshToken}
              loading={busyAction === 'refresh'}
              disabled={busyAction !== null}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.iconWrap}>
              <Laptop color={colors.plum} size={20} />
            </View>
            <View style={styles.headCopy}>
              <Text style={styles.cardTitle}>Active sessions ({sessions.length})</Text>
              <Text style={styles.cardSub}>Devices currently signed into your account</Text>
            </View>
            <RefreshCw color={colors.ink40} size={18} onPress={() => loadData(true)} />
          </View>

          {loading ? (
            <ActivityIndicator color={colors.plum} style={styles.loader} />
          ) : sessions.length === 0 ? (
            <Text style={styles.empty}>No active Keycloak sessions returned for this user.</Text>
          ) : (
            sessions.map(item => {
              const isCurrent = item.id === sessionMeta?.sessionState;
              const clientNames = item.clients ? Object.values(item.clients).join(', ') : '';
              return (
                <View key={item.id} style={[styles.sessionRow, isCurrent && styles.sessionCurrent]}>
                  <View style={styles.sessionTop}>
                    <Text style={styles.sessionIp}>{item.ipAddress || 'Unknown IP'}</Text>
                    {isCurrent ? <Text style={styles.currentPill}>This device</Text> : null}
                  </View>
                  <Text style={styles.sessionMeta}>Started: {formatEpoch(item.start)}</Text>
                  <Text style={styles.sessionMeta}>Last active: {formatEpoch(item.lastAccess)}</Text>
                  {clientNames ? <Text style={styles.sessionMeta}>Client: {clientNames}</Text> : null}
                </View>
              );
            })
          )}

          <AuthButton
            variant="outline"
            label="Revoke all sessions"
            onPress={onRevokeAll}
            loading={busyAction === 'revoke'}
            disabled={busyAction !== null}
          />
          <AuthButton
            variant="outline"
            label="Log out all devices"
            onPress={onLogoutAllDevices}
            loading={busyAction === 'logoutAll'}
            disabled={busyAction !== null}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Row({label, value, mono}: {label: string; value: string; mono?: boolean}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, mono && styles.mono]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {paddingBottom: 36, gap: 16},
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  cardHead: {flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10},
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.plumLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headCopy: {flex: 1},
  cardTitle: {fontSize: 16, fontWeight: '800', color: colors.ink},
  cardSub: {fontSize: 12, color: colors.ink40, marginTop: 1},
  badge: {borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 4},
  badgeActive: {backgroundColor: colors.sageLight},
  badgeIdle: {backgroundColor: colors.amberLight},
  badgeText: {fontSize: 11, fontWeight: '800'},
  badgeTextActive: {color: colors.sage},
  badgeTextIdle: {color: colors.amber},
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    gap: 12,
  },
  rowLabel: {color: colors.ink40, fontSize: 12, fontWeight: '700'},
  rowValue: {color: colors.ink, fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right'},
  mono: {fontSize: 11},
  actions: {marginTop: 6},
  loader: {marginVertical: 16},
  empty: {color: colors.ink60, fontSize: 13, paddingVertical: 10},
  sessionRow: {
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    padding: 12,
    marginBottom: 10,
  },
  sessionCurrent: {
    borderColor: colors.plum,
    backgroundColor: 'rgba(237,233,254,0.35)',
  },
  sessionTop: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4},
  sessionIp: {color: colors.ink, fontWeight: '700', fontSize: 14},
  currentPill: {
    backgroundColor: colors.plum,
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  sessionMeta: {color: colors.ink60, fontSize: 12, marginTop: 2},
});
