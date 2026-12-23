import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View} from 'react-native';
import {CompositeScreenProps} from '@react-navigation/native';
import {BottomTabScreenProps} from '@react-navigation/bottom-tabs';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {ProfileVerificationPendingCard} from '../../components/customer/ProfileVerificationPendingCard';
import {useAuth} from '../../context/AuthContext';
import {CustomerTabParamList, RootStackParamList} from '../../navigation/types';
import {approvalStatus, displayName, fetchCustomerList, oppositeGender, photoUrl, sendInterest} from '../../services/api';
import {tokenExpired} from '../../services/pkce';
import {colors, radii} from '../../theme/colors';
import {centered, maxWidths, useResponsive} from '../../theme/responsive';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Discover'>,
  NativeStackScreenProps<RootStackParamList>
>;

const PAGE = 10;

export function DiscoverScreen({navigation}: Props) {
  const {token, profile, loadingProfile, refreshProfile, refreshCurrentToken} = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [skip, setSkip] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const r = useResponsive();
  const columns = r.columns(300, 3, Math.min(r.width, maxWidths.wide));

  const load = useCallback(
    async (nextSkip: number, replace: boolean) => {
      if (!token || !profile) {
        setLoading(false);
        return;
      }
      const result = await fetchCustomerList(token, {
        customer_type: true,
        skip: nextSkip,
        limit: PAGE,
        filters: {role: 'customer_g', gender: oppositeGender(profile?.gender)},
      });
      const list = (result.data?.data || []).map(item => ({
        ...item,
        approvalStatus: approvalStatus(item),
      }));
      setRows(current => (replace ? list : [...current, ...list]));
      setTotal(result.data?.total || 0);
      setSkip(nextSkip);
      setLoading(false);
      setRefreshing(false);
    },
    [profile?.gender, token],
  );

  useEffect(() => {
    if (token && profile?.public_verify) {
      setLoading(true);
      load(0, true);
    } else if (profile || !token) {
      setLoading(false);
    }
  }, [load, profile, token]);

  if (loadingProfile && !refreshingStatus && rows.length === 0 && !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.rose} />
        <Text style={styles.muted}>Loading profiles…</Text>
      </View>
    );
  }

  const handleRefreshStatus = async () => {
    if (refreshingStatus) {
      return;
    }
    setRefreshingStatus(true);
    try {
      if (token && tokenExpired(token)) {
        await refreshCurrentToken();
      }
      await refreshProfile();
    } catch {
      // Keep current pending card visible if refresh fails transiently.
    } finally {
      setRefreshingStatus(false);
    }
  };

  if (profile && profile.public_verify !== true) {
    return (
      <ProfileVerificationPendingCard
        profile={profile}
        refreshing={refreshingStatus}
        onRefreshStatus={handleRefreshStatus}
        onOpenProfile={() => navigation.navigate('Account')}
      />
    );
  }

  if (loading && rows.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.rose} />
        <Text style={styles.muted}>Loading profiles…</Text>
      </View>
    );
  }

  return (
    <FlatList
      key={`cols-${columns}`}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      style={styles.listBg}
      data={rows}
      keyExtractor={(item, index) => String(item._id || item.customer_id || index)}
      contentContainerStyle={[styles.list, {padding: r.gutter}, centered(maxWidths.wide)]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load(0, true);
          }}
        />
      }
      onEndReached={() => {
        if (!loading && rows.length < total) {
          setLoading(true);
          load(skip + PAGE, false);
        }
      }}
      ListEmptyComponent={<Text style={styles.muted}>No profiles found.</Text>}
      renderItem={({item}) => {
        const id = String(item._id || item.id || item.customer_id);
        const image = photoUrl(item);
        return (
          <Pressable style={[styles.card, columns > 1 && styles.cardInGrid]} onPress={() => navigation.navigate('ProfileDetail', {id})}>
            {image ? <Image source={{uri: image}} style={[styles.photo, {height: columns > 1 ? 260 : 220}]} /> : <View style={[styles.photo, {height: columns > 1 ? 260 : 220}]} />}
            <View style={styles.meta}>
              <Text style={styles.name}>{displayName(item)}</Text>
              <Text style={styles.muted}>
                {[item.district, item.profession || item.education].filter(Boolean).join(' · ')}
              </Text>
              <Text style={styles.status}>{item.approvalStatus}</Text>
              <Pressable
                onPress={() => {
                  if (!token || !profile) {
                    return;
                  }
                  sendInterest(token, {
                    target_customer_id: id,
                    target_id: id,
                    user_customer_id: profile.customer_id || profile._id,
                    user_id: profile._id || profile.id,
                    loggedInKeycloakId: profile.keycloakId,
                    loggedInEmail: profile.email,
                    isInterested: true,
                    interestSent: true,
                    interest_sent: true,
                    status: 'Interested',
                  });
                }}>
                <Text style={styles.interest}>Send interest</Text>
              </Pressable>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface},
  listBg: {backgroundColor: colors.surface},
  list: {padding: 16},
  row: {gap: 12},
  card: {backgroundColor: colors.white, borderRadius: radii.md, marginBottom: 12, overflow: 'hidden'},
  cardInGrid: {flex: 1, maxWidth: '100%'},
  photo: {height: 220, backgroundColor: colors.plumLight},
  meta: {padding: 14},
  name: {fontSize: 18, fontWeight: '700', color: colors.ink},
  muted: {color: colors.ink40, marginTop: 4},
  status: {marginTop: 8, color: colors.sage, fontWeight: '600'},
  interest: {marginTop: 10, color: colors.rose, fontWeight: '700'},
});
