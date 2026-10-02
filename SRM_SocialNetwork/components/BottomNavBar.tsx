import { useRouter } from 'expo-router';
import {
  Bell,
  Home,
  LucideIcon,
  MessageCircle,
  Plus,
  User,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { haptics } from '../lib/haptics';
import { fontFamily, useTheme } from '../theme';
import { useNavbarScroll } from '../context/ScrollContext';
import { useUnreadNotificationCount } from '../hooks/useNotifications';
import { getHomeSection, sectionParam } from '../lib/homeSection';

export interface CustomTabBarProps {
  state?: {
    index: number;
    routes: { key: string; name: string }[];
  };
  descriptors?: any;
  navigation?: any;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Geometry Dimensions
const NAVBAR_HEIGHT = 56;
const PILL_RADIUS = 28; // NAVBAR_HEIGHT / 2
const CENTER_CIRCLE_SIZE = 62;
const CENTER_CIRCLE_RADIUS = 31; // CENTER_CIRCLE_SIZE / 2
const CUTOUT_RADIUS = 36; // 31 + 5 = 36 uniform 5px gap

// Distance from center of cutout circle (0) to where the chord endpoints meet the pill edge (y = 0 and y = 56)
// sqrt(36^2 - 28^2) = sqrt(1296 - 784) = sqrt(512) ≈ 22.63px
const CUTOUT_CHORD_X = Math.sqrt(CUTOUT_RADIUS * CUTOUT_RADIUS - PILL_RADIUS * PILL_RADIUS);

const TOTAL_NAVBAR_WIDTH = Math.min(SCREEN_WIDTH - 24, 348);
const CENTER_X = TOTAL_NAVBAR_WIDTH / 2;

// Pill Widths
const EXPANDED_PILL_WIDTH = 138;
const COLLAPSED_PILL_WIDTH = 16; // Crescent width when collapsed

const JELLY_WIDTH = 52;
const JELLY_HEIGHT = 44;

export interface TabConfig {
  key: string;
  name: string;
  label: string;
  icon: LucideIcon;
}

const TABS: TabConfig[] = [
  { key: 'index', name: 'index', label: 'Home', icon: Home },
  { key: 'chats', name: 'chats', label: 'Chats', icon: MessageCircle },
  { key: 'notifications', name: 'notifications', label: 'Activity', icon: Bell },
  { key: 'profile', name: 'profile', label: 'Profile', icon: User },
];

export const BottomNavBar: React.FC<CustomTabBarProps> = ({
  state,
  navigation,
}) => {
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { collapseProgress, expandNavbar } = useNavbarScroll();
  const { data: unreadNotifications = 0 } = useUnreadNotificationCount();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Map route state to active index (0: Home, 1: Chats, 2: Activity, 3: Profile)
  const activeIndex = useMemo(() => {
    if (!state) return 0;
    const currentRouteName = state.routes[state.index]?.name;
    const tabIdx = TABS.findIndex((t) => t.name === currentRouteName);
    return tabIdx !== -1 ? tabIdx : 0;
  }, [state]);

  // Tab Centers in shared coordinate space [0..TOTAL_NAVBAR_WIDTH]:
  // Left Pill spans [CENTER_X - CUTOUT_CHORD_X - EXPANDED_PILL_WIDTH .. CENTER_X - CUTOUT_CHORD_X]
  // Right Pill spans [CENTER_X + CUTOUT_CHORD_X .. CENTER_X + CUTOUT_CHORD_X + EXPANDED_PILL_WIDTH]
  const leftPillLeft = CENTER_X - CUTOUT_CHORD_X - EXPANDED_PILL_WIDTH;
  const rightPillLeft = CENTER_X + CUTOUT_CHORD_X;

  const tabCenters = useMemo(() => {
    return [
      leftPillLeft + 35, // Tab 0 (Home): 35px from left rounded edge
      leftPillLeft + 95, // Tab 1 (Chats): 95px from left edge
      rightPillLeft + 43, // Tab 2 (Activity): 43px from right pill left
      rightPillLeft + 103, // Tab 3 (Profile): 103px from right pill left
    ];
  }, [leftPillLeft, rightPillLeft]);

  // Shared values for Jelly animation (measured from left: 0 of barContainer)
  const indicatorX = useSharedValue(tabCenters[activeIndex] - JELLY_WIDTH / 2);
  const jellyScaleX = useSharedValue(1);
  const jellyScaleY = useSharedValue(1);

  // Trigger Jelly Spring Physics on Tab Change
  useEffect(() => {
    const targetX = tabCenters[activeIndex] - JELLY_WIDTH / 2;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      indicatorX.value = targetX;
      return;
    }

    // Trigger stretch / squishy effect during travel
    jellyScaleX.value = withTiming(1.28, { duration: 120, easing: Easing.out(Easing.quad) }, () => {
      jellyScaleX.value = withSpring(1, { stiffness: 240, damping: 12, mass: 0.7 });
    });

    jellyScaleY.value = withTiming(0.78, { duration: 120, easing: Easing.out(Easing.quad) }, () => {
      jellyScaleY.value = withSpring(1, { stiffness: 240, damping: 12, mass: 0.7 });
    });

    // Spring position to target tab X in shared coordinate space
    indicatorX.value = withSpring(targetX, {
      stiffness: 220,
      damping: 12,
      mass: 0.8,
    });
  }, [activeIndex, indicatorX, jellyScaleX, jellyScaleY, tabCenters]);

  // Handle Tab Press
  const handleTabPress = (index: number, tab: TabConfig) => {
    if (collapseProgress.value > 0.4) {
      expandNavbar();
      return;
    }

    if (state && navigation) {
      const route = state.routes.find((r) => r.name === tab.name);
      if (route) {
        const isFocused = state.routes[state.index]?.name === tab.name;
        const event = navigation.emit({
          type: 'tabPress',
          target: route.key,
          canPreventDefault: true,
        });
        if (!isFocused && !event.defaultPrevented) {
          haptics.selection();
          navigation.navigate(tab.name);
        }
        return;
      }
    }

    // Fallback navigation
    router.navigate(`/(tabs)/${tab.name}` as any);
  };

  // Center Circle Press Handler
  const handleCenterPress = () => {
    if (collapseProgress.value > 0.4) {
      // While collapsed, tapping expands the navbar back (does not trigger Create Post)
      expandNavbar();
    } else {
      // While expanded, triggers Create Post - for whichever half of Home is selected.
      haptics.medium();
      router.push({ pathname: '/create-post', params: { section: sectionParam(getHomeSection()) } });
    }
  };

  // SVG Paths for Pills with Concave Cutouts
  // Left Pill: Outer left rounded cap (r=28), straight horizontal lines, inner concave cutout (r=36)
  const leftPillPath = `M ${PILL_RADIUS} 0 L ${EXPANDED_PILL_WIDTH} 0 A ${CUTOUT_RADIUS} ${CUTOUT_RADIUS} 0 0 0 ${EXPANDED_PILL_WIDTH} ${NAVBAR_HEIGHT} L ${PILL_RADIUS} ${NAVBAR_HEIGHT} A ${PILL_RADIUS} ${PILL_RADIUS} 0 0 1 ${PILL_RADIUS} 0 Z`;

  // Right Pill: Inner concave cutout (r=36), straight horizontal lines, outer right rounded cap (r=28)
  const rightPillPath = `M 0 0 A ${CUTOUT_RADIUS} ${CUTOUT_RADIUS} 0 0 1 0 ${NAVBAR_HEIGHT} L ${EXPANDED_PILL_WIDTH - PILL_RADIUS} ${NAVBAR_HEIGHT} A ${PILL_RADIUS} ${PILL_RADIUS} 0 0 0 ${EXPANDED_PILL_WIDTH - PILL_RADIUS} 0 Z`;

  // Animated style for Left Pill folding into crescent
  const leftPillAnimatedStyle = useAnimatedStyle(() => {
    const width = interpolate(
      collapseProgress.value,
      [0, 1],
      [EXPANDED_PILL_WIDTH, COLLAPSED_PILL_WIDTH],
      Extrapolation.CLAMP,
    );
    return {
      width,
    };
  });

  // Animated style for Right Pill folding into crescent
  const rightPillAnimatedStyle = useAnimatedStyle(() => {
    const width = interpolate(
      collapseProgress.value,
      [0, 1],
      [EXPANDED_PILL_WIDTH, COLLAPSED_PILL_WIDTH],
      Extrapolation.CLAMP,
    );
    return {
      width,
    };
  });

  // Jelly Selector Animated Style (absorbed/hidden on collapse)
  const activeIndicatorStyle = useAnimatedStyle(() => {
    const opacity = interpolate(collapseProgress.value, [0, 0.35], [1, 0], Extrapolation.CLAMP);
    const scale = interpolate(collapseProgress.value, [0, 0.35], [1, 0.6], Extrapolation.CLAMP);

    return {
      transform: [
        { translateX: indicatorX.value },
        { scaleX: jellyScaleX.value * scale },
        { scaleY: jellyScaleY.value * scale },
      ],
      opacity,
    };
  });

  // Tab content (icons & labels) opacity during collapse
  const tabContentAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(collapseProgress.value, [0, 0.3], [1, 0], Extrapolation.CLAMP);
    return {
      opacity,
    };
  });

  // Center button "+" icon animated morph style
  const plusIconAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(collapseProgress.value, [0, 0.45], [1, 0], Extrapolation.CLAMP);
    const scale = interpolate(collapseProgress.value, [0, 0.45], [1, 0.5], Extrapolation.CLAMP);
    const rotate = `${interpolate(collapseProgress.value, [0, 0.45], [0, 90], Extrapolation.CLAMP)}deg`;

    return {
      opacity,
      transform: [{ scale }, { rotate }],
    };
  });

  // Center button active tab icon animated morph style
  const activeTabIconAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(collapseProgress.value, [0.55, 1], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(collapseProgress.value, [0.55, 1], [0.5, 1], Extrapolation.CLAMP);
    const rotate = `${interpolate(collapseProgress.value, [0.55, 1], [-45, 0], Extrapolation.CLAMP)}deg`;

    return {
      opacity,
      transform: [{ scale }, { rotate }],
    };
  });

  if (isKeyboardVisible) {
    return null;
  }

  const ActiveTabIconComponent = TABS[activeIndex]?.icon ?? Home;

  return (
    <View
      style={[styles.outerWrapper, { bottom: Math.max(insets.bottom, 12) }]}
      pointerEvents="box-none"
    >
      <View style={[styles.barContainer, { width: TOTAL_NAVBAR_WIDTH }]} pointerEvents="box-none">
        {/* ============================================================ */}
        {/* LAYER 1: Pill Backgrounds (Left & Right Capsules with Cutout) */}
        {/* ============================================================ */}

        {/* Left Pill Background */}
        <Animated.View
          style={[
            styles.pillWrapper,
            {
              right: CENTER_X + CUTOUT_CHORD_X,
              borderTopLeftRadius: PILL_RADIUS,
              borderBottomLeftRadius: PILL_RADIUS,
              borderLeftWidth: 1.5,
              borderColor: colors.navbarBorder,
            },
            leftPillAnimatedStyle,
          ]}
          pointerEvents="none"
        >
          <Svg
            width={EXPANDED_PILL_WIDTH}
            height={NAVBAR_HEIGHT}
            style={styles.pillSvgLeft}
            pointerEvents="none"
          >
            <Path
              d={leftPillPath}
              fill={colors.navbar}
              stroke={colors.navbarBorder}
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>

        {/* Right Pill Background */}
        <Animated.View
          style={[
            styles.pillWrapper,
            {
              left: CENTER_X + CUTOUT_CHORD_X,
              borderTopRightRadius: PILL_RADIUS,
              borderBottomRightRadius: PILL_RADIUS,
              borderRightWidth: 1.5,
              borderColor: colors.navbarBorder,
            },
            rightPillAnimatedStyle,
          ]}
          pointerEvents="none"
        >
          <Svg
            width={EXPANDED_PILL_WIDTH}
            height={NAVBAR_HEIGHT}
            style={styles.pillSvgRight}
            pointerEvents="none"
          >
            <Path
              d={rightPillPath}
              fill={colors.navbar}
              stroke={colors.navbarBorder}
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>

        {/* ============================================================ */}
        {/* LAYER 2: Shared Coordinate Jelly Indicator (Underneath Icons) */}
        {/* ============================================================ */}
        <Animated.View
          style={[styles.jellyIndicator, { backgroundColor: colors.brand, shadowColor: colors.brand }, activeIndicatorStyle]}
          pointerEvents="none"
        />

        {/* ============================================================ */}
        {/* LAYER 3: Tab Buttons (Home, Chats, Activity, Profile)        */}
        {/* ============================================================ */}
        <Animated.View
          style={[styles.tabsOverlay, tabContentAnimatedStyle]}
          pointerEvents="box-none"
        >
          {TABS.map((tab, idx) => {
            const isActive = activeIndex === idx;
            const Icon = tab.icon;
            const centerX = tabCenters[idx];

            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.tabButton,
                  {
                    left: centerX - 28, // 56px wide touch target centered at centerX
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => handleTabPress(idx, tab)}
                accessibilityRole="button"
                accessibilityLabel={
                  tab.name === 'notifications' && unreadNotifications > 0
                    ? `${tab.label}, ${unreadNotifications} unread`
                    : tab.label
                }
              >
                {tab.name === 'notifications' && unreadNotifications > 0 ? (
                  // Pops in when the first unread lands, and out when Activity is read.
                  <Animated.View
                    entering={ZoomIn.springify().damping(9).stiffness(260)}
                    exiting={ZoomOut.duration(150)}
                    style={[styles.unreadDot, { backgroundColor: colors.brand, borderColor: colors.navbar }]}
                    pointerEvents="none"
                  />
                ) : null}
                <Icon
                  size={20}
                  color={isActive ? colors.onAccent : colors.navbarInk}
                  strokeWidth={isActive ? 2.5 : 1.8}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.labelText,
                    isActive ? styles.activeLabelText : styles.inactiveLabelText,
                    { color: isActive ? colors.onAccent : colors.navbarInk },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </Animated.View>

        {/* ============================================================ */}
        {/* LAYER 4: Center Circle Button (+ / Morph Active Tab)         */}
        {/* ============================================================ */}
        <TouchableOpacity
          style={[
            styles.centerCircle,
            {
              left: CENTER_X - CENTER_CIRCLE_RADIUS,
              backgroundColor: colors.navbar,
              borderColor: colors.navbarBorder,
            },
          ]}
          activeOpacity={0.85}
          onPress={handleCenterPress}
          accessibilityRole="button"
          accessibilityLabel="Create post or expand navigation bar"
        >
          {/* Expanded State: "+" Create Post Icon */}
          <Animated.View style={[styles.centerIconContainer, plusIconAnimatedStyle]}>
            <Plus size={24} color={colors.brand} strokeWidth={2.6} />
          </Animated.View>

          {/* Collapsed State: Current Active Tab Icon (Morphed) */}
          <Animated.View style={[styles.centerIconContainer, activeTabIconAnimatedStyle]}>
            <ActiveTabIconComponent
              size={22}
              color={colors.brand}
              strokeWidth={2.4}
            />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  barContainer: {
    height: CENTER_CIRCLE_SIZE,
    position: 'relative',
  },
  pillWrapper: {
    position: 'absolute',
    height: NAVBAR_HEIGHT,
    top: (CENTER_CIRCLE_SIZE - NAVBAR_HEIGHT) / 2,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
    zIndex: 1,
  },
  pillSvgLeft: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
  },
  pillSvgRight: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  jellyIndicator: {
    position: 'absolute',
    top: (CENTER_CIRCLE_SIZE - JELLY_HEIGHT) / 2,
    left: 0,
    width: JELLY_WIDTH,
    height: JELLY_HEIGHT,
    borderRadius: 18,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 3,
  },
  tabsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
  tabButton: {
    position: 'absolute',
    top: (CENTER_CIRCLE_SIZE - NAVBAR_HEIGHT) / 2,
    width: 56,
    height: NAVBAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  labelText: {
    fontFamily,
    fontSize: 9.5,
    fontWeight: '500',
    marginTop: 2,
  },
  activeLabelText: {
    fontWeight: '700',
  },
  inactiveLabelText: {},
  unreadDot: {
    position: 'absolute',
    top: 9,
    right: 14,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    zIndex: 2,
  },
  centerCircle: {
    position: 'absolute',
    top: 0,
    width: CENTER_CIRCLE_SIZE,
    height: CENTER_CIRCLE_SIZE,
    borderRadius: CENTER_CIRCLE_RADIUS,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 10,
  },
  centerIconContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
  },
});
