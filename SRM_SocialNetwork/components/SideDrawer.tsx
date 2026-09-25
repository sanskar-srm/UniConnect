import { useRouter } from 'expo-router';
import {
  ChevronRight,
  GraduationCap,
  Info,
  LogOut,
  Settings,
  X,
} from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useDrawer } from '../context/DrawerContext';
import { Avatar } from './Avatar';
import { FacultyBadge } from './FacultyBadge';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.78, 310);
const ANIM_DURATION = 250;

export const SideDrawer: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { isOpen, closeDrawer } = useDrawer();

  const animProgress = useSharedValue(0);
  const [modalVisible, setModalVisible] = React.useState(isOpen);

  // Sync open state with animation
  useEffect(() => {
    if (isOpen) {
      setModalVisible(true);
      animProgress.value = withTiming(1, {
        duration: ANIM_DURATION,
        easing: Easing.out(Easing.cubic),
      });
      if (Platform.OS !== 'web') {
        AccessibilityInfo.announceForAccessibility?.('Navigation drawer opened');
      }
    } else {
      animProgress.value = withTiming(
        0,
        {
          duration: ANIM_DURATION,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setModalVisible)(false);
          }
        }
      );
    }
  }, [isOpen, animProgress]);

  // Android hardware back button
  useEffect(() => {
    if (!isOpen) return;

    const onBackPress = () => {
      closeDrawer();
      return true; // handled
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [isOpen, closeDrawer]);

  // Swipe back gesture (swipe left to close)
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dx < -15 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -40 || gestureState.vx < -0.3) {
          closeDrawer();
        }
      },
    })
  ).current;

  const scrimAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(animProgress.value, [0, 1], [0, 0.5]),
    };
  });

  const drawerAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          translateX: interpolate(animProgress.value, [0, 1], [-DRAWER_WIDTH, 0]),
        },
      ],
    };
  });

  const handleNavigate = (route: string) => {
    closeDrawer();
    setTimeout(() => {
      router.push(route as any);
    }, 120);
  };

  if (!modalVisible) return null;

  return (
    <Modal
      transparent
      visible={modalVisible}
      animationType="none"
      onRequestClose={closeDrawer}
      statusBarTranslucent
    >
      <View style={styles.overlay} {...panResponder.panHandlers}>
        {/* Dimmed Scrim */}
        <Animated.View style={[styles.scrim, scrimAnimatedStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeDrawer}
            accessibilityRole="button"
            accessibilityLabel="Close navigation drawer"
          />
        </Animated.View>

        {/* Side Sheet Drawer */}
        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              paddingTop: Math.max(insets.top, 16),
              paddingBottom: Math.max(insets.bottom, 16),
            },
            drawerAnimatedStyle,
          ]}
          accessibilityViewIsModal
        >
          {/* Header with App Branding and Close Button */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.logoBadge}>
                <GraduationCap size={20} color={COLORS.whiteText} />
              </View>
              <View>
                <Text style={styles.brandTitle}>
                  Uni<Text style={styles.brandAccent}>Connect</Text>
                </Text>
                <Text style={styles.brandSubtitle}>
                  {user?.university.shortName ?? 'SRM UNIVERSITY'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={closeDrawer}
              style={styles.closeBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            >
              <X size={20} color={COLORS.secondaryText} />
            </TouchableOpacity>
          </View>

          {/* User Preview Section */}
          {user && (
            <View style={styles.userCard}>
              <Avatar name={user.fullName} uri={user.avatarUrl} size={40} role={user.role} />
              <View style={styles.userInfo}>
                <View style={styles.userNameRow}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {user.fullName}
                  </Text>
                  <FacultyBadge role={user.role} />
                </View>
                <Text style={styles.userEmail} numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.divider} />

          {/* Menu Items */}
          <View style={styles.menuList}>
            {/* Settings */}
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleNavigate('/settings')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Go to Settings"
            >
              <View style={styles.iconCircle}>
                <Settings size={18} color={COLORS.primaryDark} />
              </View>
              <Text style={styles.menuLabel}>Settings</Text>
              <ChevronRight size={18} color={COLORS.mutedText} />
            </TouchableOpacity>

            {/* About App */}
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleNavigate('/about')}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Go to About App"
            >
              <View style={styles.iconCircle}>
                <Info size={18} color={COLORS.primaryDark} />
              </View>
              <Text style={styles.menuLabel}>About App</Text>
              <ChevronRight size={18} color={COLORS.mutedText} />
            </TouchableOpacity>
          </View>

          {/* Bottom Footer with Sign Out */}
          <View style={styles.footer}>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={() => {
                closeDrawer();
                signOut();
              }}
              activeOpacity={0.8}
            >
              <LogOut size={16} color="#DC2626" />
              <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
            <Text style={styles.versionText}>UniConnect Mobile v1.0.0</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
  },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#FAF7F2',
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 20,
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    letterSpacing: -0.3,
  },
  brandAccent: {
    color: COLORS.accentOrange,
  },
  brandSubtitle: {
    fontSize: 9.5,
    fontWeight: FONTS.semibold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.6,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginTop: 14,
    gap: 12,
  },
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
  },
  userEmail: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderBeige,
    marginVertical: 14,
  },
  menuList: {
    flex: 1,
    paddingTop: 6,
    gap: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: FONTS.medium as any,
    color: COLORS.primaryDark,
  },
  footer: {
    paddingBottom: 4,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: FONTS.semibold as any,
    color: '#DC2626',
  },
  versionText: {
    fontSize: 10.5,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 10,
  },
});
