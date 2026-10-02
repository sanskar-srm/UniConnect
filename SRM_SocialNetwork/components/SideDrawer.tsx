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
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { useAuth } from '../context/AuthContext';
import { useDrawer } from '../context/DrawerContext';
import { Avatar } from './Avatar';
import { FacultyBadge } from './FacultyBadge';
import { useTheme } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.78, 310);
const ANIM_DURATION = 250;

export const SideDrawer: React.FC = () => {
  const { colors } = useTheme();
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
          <View className="flex-row items-center justify-between py-2">
            <View className="flex-row items-center gap-2.5">
              <View className="bg-secondary-foreground h-9 w-9 items-center justify-center rounded-[10px]">
                <GraduationCap size={20} color={colors.onAccent} />
              </View>
              <View>
                <Text className="text-secondary-foreground text-base font-bold tracking-tight">
                  Uni<Text className="text-brand text-base font-bold">Connect</Text>
                </Text>
                <Text className="text-muted-foreground text-[9.5px] font-semibold tracking-[0.6px]">
                  {user?.university.shortName ?? 'SRM UNIVERSITY'}
                </Text>
              </View>
            </View>

            <Button
              variant="secondary"
              size="icon-sm"
              onPress={closeDrawer}
              accessibilityLabel="Close menu"
              className="h-[34px] w-[34px] rounded-full"
            >
              <X size={20} color={colors.subtleForeground} />
            </Button>
          </View>

          {/* User Preview Section */}
          {user && (
            <Card className="mt-3.5 flex-row items-center gap-3 rounded-2xl p-3">
              <Avatar name={user.fullName} uri={user.avatarUrl} size={40} role={user.role} />
              <View className="flex-1">
                <View className="flex-row items-center">
                  <Text className="shrink text-[13.5px] font-bold" numberOfLines={1}>
                    {user.fullName}
                  </Text>
                  <FacultyBadge role={user.role} />
                </View>
                <Text className="text-muted-foreground mt-0.5 text-[11px]" numberOfLines={1}>
                  {user.email}
                </Text>
              </View>
            </Card>
          )}

          <Separator className="my-3.5" />

          {/* Menu Items */}
          <View className="flex-1 gap-1.5 pt-1.5">
            <MenuItem
              icon={<Settings size={18} color={colors.secondaryForeground} />}
              label="Settings"
              onPress={() => handleNavigate('/settings')}
            />
            <MenuItem
              icon={<Info size={18} color={colors.secondaryForeground} />}
              label="About App"
              onPress={() => handleNavigate('/about')}
            />
          </View>

          {/* Bottom Footer with Sign Out */}
          <View className="pb-1">
            <Separator className="my-3.5" />
            <Button
              variant="ghost"
              className="justify-start px-2 active:bg-destructive/10"
              onPress={() => {
                closeDrawer();
                signOut();
              }}
            >
              <LogOut size={16} color="#DC2626" />
              <Text className="text-[13px] font-semibold text-destructive">Sign Out</Text>
            </Button>
            <Text className="text-muted-foreground mt-2.5 text-center text-[10.5px]">UniConnect Mobile v1.0.0</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

/** One row in the drawer's menu. */
function MenuItem({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      className="bg-card border-border active:bg-secondary/60 flex-row items-center rounded-xl border p-3"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Go to ${label}`}
    >
      <View className="bg-secondary mr-3 h-8 w-8 items-center justify-center rounded-full">{icon}</View>
      <Text className="text-secondary-foreground flex-1 text-sm font-medium">{label}</Text>
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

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
});
