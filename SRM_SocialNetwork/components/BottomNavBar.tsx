import { Bell, Compass, Home, LucideIcon, User } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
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
  withTiming
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../constants/theme';
import { useNavbarScroll } from '../context/ScrollContext';

export interface CustomTabBarProps {
  state?: {
    index: number;
    routes: { key: string; name: string }[];
  };
  descriptors?: any;
  navigation?: any;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Navbar Dimensions
const EXTENDED_WIDTH = Math.min(SCREEN_WIDTH - 32, 360);
const COLLAPSED_WIDTH = 64;
const NAVBAR_HEIGHT = 60;
const TAB_COUNT = 4;
const EXTENDED_TAB_WIDTH = EXTENDED_WIDTH / TAB_COUNT;

export interface TabConfig {
  key: string;
  name: string;
  label: string;
  icon: LucideIcon;
}

const DEFAULT_TABS: TabConfig[] = [
  { key: 'index', name: 'index', label: 'Home', icon: Home },
  { key: 'explore', name: 'explore', label: 'Explore', icon: Compass },
  { key: 'notifications', name: 'notifications', label: 'Activity', icon: Bell },
  { key: 'profile', name: 'profile', label: 'Profile', icon: User },
];

export const BottomNavBar: React.FC<CustomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { collapseProgress } = useNavbarScroll();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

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

  // Active Index
  const activeIndex = state ? state.index : 0;

  // Shared values for Jelly animation
  const indicatorX = useSharedValue(activeIndex * EXTENDED_TAB_WIDTH);
  const jellyScaleX = useSharedValue(1);
  const jellyScaleY = useSharedValue(1);

  // Trigger Jelly Spring Physics on Tab Change
  useEffect(() => {
    const targetX = activeIndex * EXTENDED_TAB_WIDTH;

    // Trigger stretch / squishy effect during travel
    jellyScaleX.value = withTiming(1.28, { duration: 120, easing: Easing.out(Easing.quad) }, () => {
      jellyScaleX.value = withSpring(1, { stiffness: 240, damping: 12, mass: 0.7 });
    });

    jellyScaleY.value = withTiming(0.78, { duration: 120, easing: Easing.out(Easing.quad) }, () => {
      jellyScaleY.value = withSpring(1, { stiffness: 240, damping: 12, mass: 0.7 });
    });

    // Spring position to target tab X
    indicatorX.value = withSpring(targetX, {
      stiffness: 220,
      damping: 12,
      mass: 0.8,
    });
  }, [activeIndex, indicatorX, jellyScaleX, jellyScaleY]);

 const containerAnimatedStyle = useAnimatedStyle(() => {
  const width = interpolate(
    collapseProgress.value,
    [0, 1],
    [EXTENDED_WIDTH, COLLAPSED_WIDTH],
    Extrapolation.CLAMP
  );

  // Natural centered left edge at the CURRENT width
  const naturalLeft = (SCREEN_WIDTH - width) / 2;
  // Desired left edge when collapsed
  const targetLeft = 16;

  const translateX = interpolate(
    collapseProgress.value,
    [0, 1],
    [0, targetLeft - (SCREEN_WIDTH - COLLAPSED_WIDTH) / 2],
    Extrapolation.CLAMP
  );

    return {
      width,
      transform: [{ translateX }],
    };
  });

  // Active Glow Pill Animated Style (Jelly Physics)
  const activeIndicatorStyle = useAnimatedStyle(() => {
    // When collapsed, indicator centers inside 64px pill
    const currentX = interpolate(
      collapseProgress.value,
      [0, 1],
      [indicatorX.value + (EXTENDED_TAB_WIDTH - 55) / 2, 8],
      Extrapolation.CLAMP
    );

    const opacity = interpolate(collapseProgress.value, [0, 0.8, 1], [1, 0.5, 1], Extrapolation.CLAMP);

    return {
      transform: [
        { translateX: currentX },
        { scaleX: jellyScaleX.value },
        { scaleY: jellyScaleY.value },
      ],
      opacity,
    };
  });

  // Label Opacity & Collapsing Width Style
  const labelAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(collapseProgress.value, [0, 0.4], [1, 0], Extrapolation.CLAMP);
    const scale = interpolate(collapseProgress.value, [0, 0.4], [1, 0.7], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [{ scale }],
    };
  });

  const handleTabPress = (index: number, routeName: string, routeKey?: string) => {
    if (navigation && routeKey) {
      const event = navigation.emit({
        type: 'tabPress',
        target: routeKey,
        canPreventDefault: true,
      });

      if (activeIndex !== index && !event.defaultPrevented) {
        navigation.navigate(routeName);
      }
    }
  };

  if (isKeyboardVisible) {
    return null;
  }

  return (
    <View style={[styles.outerWrapper, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <Animated.View style={[styles.container, containerAnimatedStyle]}>
        {/* Active Glossy Jelly Glow Pill */}
        <Animated.View style={[styles.activeGlowPill, activeIndicatorStyle]} />

        {/* Tab Items */}
        <View style={styles.tabsRow}>
          {DEFAULT_TABS.map((tab, index) => {
            const isActive = activeIndex === index;
            const route = state?.routes[index];
            const routeKey = route?.key;
            const routeName = route?.name || tab.name;

            const IconComponent = tab.icon;

            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.8}
                onPress={() => handleTabPress(index, routeName, routeKey)}
                style={styles.tabButton}
              >
                <IconComponent
                  size={20}
                  color={isActive ? COLORS.whiteText : COLORS.mutedText}
                  strokeWidth={isActive ? 2.5 : 1.8}
                />

                {/* Animated Label */}
                <Animated.View style={[styles.labelWrapper, labelAnimatedStyle]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.labelText,
                      isActive ? styles.activeLabelText : styles.inactiveLabelText,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Animated.View>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 24 : 16,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  container: {
    height: NAVBAR_HEIGHT,
    backgroundColor: '#251A14', // Dark floating pill
    borderRadius: 32,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#4E372A',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  activeGlowPill: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 22,
    backgroundColor: COLORS.accentOrange,
    shadowColor: COLORS.accentOrange,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: '100%',
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    zIndex: 2,
  },
  labelWrapper: {
    marginTop: 2,
    overflow: 'hidden',
  },
  labelText: {
    fontSize: 10,
    fontWeight: FONTS.medium as any,
  },
  activeLabelText: {
    color: COLORS.whiteText,
    fontWeight: FONTS.bold as any,
  },
  inactiveLabelText: {
    color: COLORS.mutedText,
  },
});
