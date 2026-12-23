import React from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react-native';
import {colors, radii} from '../../theme/colors';
import {centered, maxWidths, useResponsive} from '../../theme/responsive';

interface ProfileVerificationPendingCardProps {
  profile: any;
  refreshing: boolean;
  onRefreshStatus: () => void;
  onOpenProfile: () => void;
}

function resolveMediaUrl(value: unknown): string {
  if (!value) {
    return '';
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'object' && typeof (value as any).url === 'string') {
    return (value as any).url.trim();
  }
  return '';
}

export function ProfileVerificationPendingCard({
  profile,
  refreshing,
  onRefreshStatus,
  onOpenProfile,
}: ProfileVerificationPendingCardProps) {
  const r = useResponsive();

  const idProofUrl = resolveMediaUrl(profile?.identity_proff);
  const hasIdProof = Boolean(idProofUrl);

  const familyPhotoUrl =
    Array.isArray(profile?.family_photos) && profile.family_photos.length > 0
      ? resolveMediaUrl(profile.family_photos[0])
      : resolveMediaUrl(profile?.family_photo);
  const hasFamilyPhoto = Boolean(familyPhotoUrl);

  const horoObj = profile?.horoscopeDetails || {};
  const starVal = horoObj.star || profile?.star;
  const rasiVal = horoObj.rasi || profile?.rasi;
  const jathagamUrl = resolveMediaUrl(horoObj.jathagam) || resolveMediaUrl(profile?.jathagam);
  const hasHoroscope = Boolean(starVal || rasiVal || jathagamUrl);

  const famObj = profile?.familyBackground || {};
  const fatherVal = famObj.father_name || profile?.father_name;
  const motherVal = famObj.mother_name || profile?.mother_name;
  const famTypeVal = famObj.family_type || profile?.family_type;
  const famStatusVal = famObj.family_status || profile?.family_status;
  const famAddressVal = famObj.family_address || profile?.family_address;
  const hasFamilyBackground = Boolean(
    fatherVal || motherVal || famTypeVal || famStatusVal || famAddressVal,
  );

  const lifeObj = profile?.lifeStyle || {};
  const dietVal = lifeObj.diet || profile?.diet;
  const smokingVal = lifeObj.smoking || profile?.smoking;
  const drinkingVal = lifeObj.drinking || profile?.drinking;
  const livingWithVal = lifeObj.living_with || profile?.living_with;
  const relocateVal = lifeObj.willing_to_relocate || profile?.willing_to_relocate;
  const interestsVal = lifeObj.interests || profile?.interests;
  const hasLifestyle = Boolean(
    dietVal || smokingVal || drinkingVal || livingWithVal || relocateVal || interestsVal,
  );

  const allStepsComplete =
    hasIdProof &&
    hasFamilyPhoto &&
    hasHoroscope &&
    hasFamilyBackground &&
    hasLifestyle;

  const openSupport = () => {
    Linking.openURL('mailto:support@soulconect.com?subject=Profile%20Verification%20Query').catch(
      () => undefined,
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.scrollContent, {padding: r.gutter}, centered(maxWidths.reading)]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefreshStatus} />
      }>
      <View style={styles.card}>
        <View style={styles.hero}>
          <View style={styles.clockBadge}>
            <Clock color={colors.amber} size={34} />
          </View>
          <Text style={styles.title}>Profile Verification Pending</Text>
          <Text style={styles.subtitle}>
            Welcome to Soul Connect! To ensure a safe, secure, and authentic matchmaking
            environment, we manually review and verify every profile before activation.
          </Text>

          {profile?.public_verify_command_helper ? (
            <View style={styles.adminNote}>
              <Text style={styles.adminNoteText}>{profile.public_verify_command_helper}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={onOpenProfile}
            style={({pressed}) => [styles.updateBtn, pressed && styles.pressed]}>
            <Text style={styles.updateBtnText}>Update Profile</Text>
            <ArrowRight color={colors.white} size={16} />
          </Pressable>
        </View>

        <View style={styles.timelineSection}>
          <Text style={styles.sectionLabel}>Verification Checkpoints</Text>

          <Checkpoint
            status="done"
            title="Profile Registered"
            description="Your matrimonial profile has been successfully created."
          />

          <Checkpoint
            status={hasIdProof ? 'done' : 'pending'}
            title="Identity Proof Upload"
            badge={!hasIdProof ? 'Action Required' : undefined}
            description={
              hasIdProof
                ? 'Document successfully uploaded and received.'
                : 'Please upload a valid Govt ID (Aadhaar, Passport, etc.) to proceed with verification.'
            }
          />

          <Checkpoint
            status={hasFamilyPhoto ? 'done' : 'pending'}
            title="Family Photo Upload"
            badge={!hasFamilyPhoto ? 'Action Required' : undefined}
            description={
              hasFamilyPhoto
                ? 'Family photo successfully uploaded (Max 1 photo).'
                : 'Please upload a Family Photo (Max 1 photo) for profile verification.'
            }>
            {hasFamilyPhoto ? (
              <View style={styles.previewCard}>
                <Image source={{uri: familyPhotoUrl}} style={styles.familyThumb} />
                <View style={styles.previewCopy}>
                  <Text style={styles.previewTitle}>Family Photo Uploaded</Text>
                  <Text style={styles.previewMeta}>✓ Max 1 photo verified</Text>
                </View>
              </View>
            ) : null}
          </Checkpoint>

          <Checkpoint
            status={hasHoroscope ? 'done' : 'pending'}
            title="Horoscope & Birth Details"
            badge={!hasHoroscope ? 'Action Required' : undefined}
            description={
              hasHoroscope
                ? 'Horoscope & birth details provided.'
                : 'Please add your Horoscope details (Star, Rasi, etc.) or upload Jathagam in your Profile.'
            }>
            {hasHoroscope ? (
              <View style={[styles.previewCard, styles.horoCard]}>
                <View style={styles.emojiBox}>
                  <Text style={styles.emojiText}>⭐</Text>
                </View>
                <View style={styles.previewCopy}>
                  <Text style={styles.previewTitle}>Horoscope Verified</Text>
                  <Text style={styles.previewMeta}>
                    ✓ {starVal ? `Star: ${starVal}` : 'Jathagam uploaded'}
                    {rasiVal ? `  ·  Rasi: ${rasiVal}` : ''}
                  </Text>
                </View>
              </View>
            ) : null}
          </Checkpoint>

          <Checkpoint
            status={hasFamilyBackground ? 'done' : 'pending'}
            title="Family Background Details"
            badge={!hasFamilyBackground ? 'Action Required' : undefined}
            description={
              hasFamilyBackground
                ? 'Family background and address details provided.'
                : 'Please add your Family Background details (Father, Mother, Status, Address, etc.) in your Profile.'
            }>
            {hasFamilyBackground ? (
              <View style={[styles.previewCard, styles.familyBgCard]}>
                <View style={[styles.emojiBox, styles.purpleBox]}>
                  <Text style={styles.emojiText}>🏠</Text>
                </View>
                <View style={styles.previewCopy}>
                  <Text style={styles.previewTitle}>Family Background Verified</Text>
                  <Text style={styles.previewMeta}>
                    ✓{' '}
                    {fatherVal
                      ? `Father: ${fatherVal}`
                      : famStatusVal
                        ? `Status: ${famStatusVal}`
                        : 'Details Provided'}
                  </Text>
                </View>
              </View>
            ) : null}
          </Checkpoint>

          <Checkpoint
            status={hasLifestyle ? 'done' : 'pending'}
            title="Lifestyle Details"
            badge={!hasLifestyle ? 'Action Required' : undefined}
            description={
              hasLifestyle
                ? 'Lifestyle habits and personal preferences provided.'
                : 'Please add your Lifestyle details (Diet, Smoking, Drinking, Living arrangements, Interests) in your Profile.'
            }>
            {hasLifestyle ? (
              <View style={[styles.previewCard, styles.lifestyleCard]}>
                <View style={[styles.emojiBox, styles.greenBox]}>
                  <Text style={styles.emojiText}>🌿</Text>
                </View>
                <View style={styles.previewCopy}>
                  <Text style={styles.previewTitle}>Lifestyle Verified</Text>
                  <Text style={styles.previewMeta}>
                    ✓{' '}
                    {dietVal
                      ? `Diet: ${dietVal}`
                      : interestsVal
                        ? `Interests: ${interestsVal}`
                        : 'Details Provided'}
                  </Text>
                </View>
              </View>
            ) : null}
          </Checkpoint>

          <Checkpoint
            status={allStepsComplete ? 'review' : 'locked'}
            title="Manual Verification Check"
            description={
              allStepsComplete
                ? 'Our admin team is verifying your documents, family photo, horoscope, family background, and lifestyle details.'
                : 'Awaiting ID proof, family photo, horoscope, family background & lifestyle submission before review can begin.'
            }
          />

          <Checkpoint
            status="locked"
            last
            title="Profile Activation"
            description="You will receive full access to search and view matches once approved."
          />

          <Pressable
            onPress={onRefreshStatus}
            disabled={refreshing}
            style={({pressed}) => [
              styles.refreshBtn,
              refreshing && styles.btnDisabled,
              pressed && styles.pressed,
            ]}>
            {refreshing ? (
              <ActivityIndicator color={colors.plum} size="small" />
            ) : (
              <RefreshCw color={colors.plum} size={16} />
            )}
            <Text style={styles.refreshBtnText}>
              {refreshing ? 'Refreshing Status…' : 'Refresh Status'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>Need help or want to check status?</Text>
          <Text style={styles.footerSub}>
            We usually complete reviews within 2 to 24 hours.
          </Text>
          <View style={styles.footerActions}>
            <Pressable
              onPress={onOpenProfile}
              style={({pressed}) => [
                !hasIdProof ? styles.uploadIdBtn : styles.viewProfileBtn,
                pressed && styles.pressed,
              ]}>
              <Text style={!hasIdProof ? styles.uploadIdText : styles.viewProfileText}>
                {!hasIdProof ? 'Upload ID Proof' : 'View My Profile'}
              </Text>
              {!hasIdProof ? <ArrowRight color={colors.white} size={15} /> : null}
            </Pressable>
            <Pressable
              onPress={openSupport}
              style={({pressed}) => [styles.supportBtn, pressed && styles.pressed]}>
              <Mail color={colors.ink80} size={15} />
              <Text style={styles.supportText}>Contact Support</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function Checkpoint({
  status,
  title,
  description,
  badge,
  last,
  children,
}: {
  status: 'done' | 'pending' | 'review' | 'locked';
  title: string;
  description: string;
  badge?: string;
  last?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepTrackCol}>
        <View
          style={[
            styles.stepIconCircle,
            status === 'done' && styles.circleDone,
            status === 'pending' && styles.circlePending,
            status === 'review' && styles.circleReview,
            status === 'locked' && styles.circleLocked,
          ]}>
          {status === 'done' ? (
            <Check color={colors.white} size={14} />
          ) : status === 'pending' ? (
            <AlertTriangle color={colors.white} size={13} />
          ) : status === 'review' ? (
            <RefreshCw color={colors.amber} size={13} />
          ) : (
            <Lock color={colors.ink40} size={13} />
          )}
        </View>
        {!last ? <View style={styles.stepLine} /> : null}
      </View>
      <View style={[styles.stepBody, last && styles.stepBodyLast]}>
        <View style={styles.stepTitleRow}>
          <Text style={styles.stepTitle}>{title}</Text>
          {badge ? <Text style={styles.actionBadge}>{badge}</Text> : null}
        </View>
        <Text style={styles.stepDesc}>{description}</Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.surface},
  scrollContent: {paddingVertical: 20, paddingBottom: 36},
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: {width: 0, height: 6},
    elevation: 2,
  },
  hero: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#FFF7FA',
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  clockBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.amberLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FEF3C7',
    marginBottom: 16,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.ink,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.ink60,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
  },
  adminNote: {
    marginTop: 14,
    backgroundColor: colors.amberLight,
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: radii.sm,
    padding: 12,
    width: '100%',
  },
  adminNoteText: {
    color: '#92400E',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    textAlign: 'center',
  },
  updateBtn: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.plum,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radii.sm,
  },
  updateBtnText: {color: colors.white, fontSize: 14, fontWeight: '700'},
  timelineSection: {padding: 20},
  sectionLabel: {
    color: colors.ink40,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginBottom: 18,
  },
  stepRow: {flexDirection: 'row', alignItems: 'stretch'},
  stepTrackCol: {width: 30, alignItems: 'center', marginRight: 12},
  stepIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: {backgroundColor: colors.sage},
  circlePending: {backgroundColor: colors.amber},
  circleReview: {backgroundColor: colors.amberLight},
  circleLocked: {backgroundColor: '#F1F5F9'},
  stepLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#E2E8F0',
    marginVertical: 4,
    minHeight: 18,
  },
  stepBody: {flex: 1, paddingBottom: 20},
  stepBodyLast: {paddingBottom: 8},
  stepTitleRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8},
  stepTitle: {color: colors.ink, fontSize: 14, fontWeight: '700'},
  actionBadge: {
    backgroundColor: colors.amberLight,
    color: '#B45309',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  stepDesc: {color: colors.ink60, fontSize: 12, lineHeight: 18, marginTop: 3},
  previewCard: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radii.sm,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  horoCard: {backgroundColor: '#FFFBEB', borderColor: '#FDE68A'},
  familyBgCard: {backgroundColor: '#FAF5FF', borderColor: '#E9D5FF'},
  lifestyleCard: {backgroundColor: '#ECFDF5', borderColor: '#A7F3D0'},
  familyThumb: {width: 52, height: 64, borderRadius: 10, backgroundColor: '#E2E8F0'},
  emojiBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purpleBox: {backgroundColor: '#F3E8FF'},
  greenBox: {backgroundColor: '#D1FAE5'},
  emojiText: {fontSize: 16},
  previewCopy: {flex: 1},
  previewTitle: {color: colors.ink, fontSize: 12, fontWeight: '800'},
  previewMeta: {color: colors.sage, fontSize: 11, fontWeight: '700', marginTop: 2},
  refreshBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.plum,
    backgroundColor: colors.plumLight,
  },
  refreshBtnText: {color: colors.plumDark, fontSize: 14, fontWeight: '800'},
  btnDisabled: {opacity: 0.65},
  footer: {
    padding: 20,
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  footerTitle: {color: colors.ink, fontSize: 14, fontWeight: '700'},
  footerSub: {color: colors.ink60, fontSize: 12, marginTop: 2},
  footerActions: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14},
  uploadIdBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#C28B70',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
  },
  uploadIdText: {color: colors.white, fontSize: 13, fontWeight: '700'},
  viewProfileBtn: {
    flex: 1,
    minWidth: 130,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
  },
  viewProfileText: {color: colors.ink80, fontSize: 13, fontWeight: '700'},
  supportBtn: {
    flex: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: radii.sm,
  },
  supportText: {color: colors.ink80, fontSize: 13, fontWeight: '700'},
  pressed: {opacity: 0.85},
});
