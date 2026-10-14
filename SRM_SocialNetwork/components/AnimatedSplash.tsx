import * as SplashScreen from 'expo-splash-screen';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { fontFamily, useTheme } from '../theme';

/**
 * The only visible splash. The native splash (app.json) is just the background colour (a blank
 * image), so the logo appears here, animated, rather than twice. The logo fills 62.5% of
 * splash-icon.png.
 */
const SPLASH_IMAGE = require('../assets/images/splash-icon.png');
const IMAGE_SIZE = 200;
const LOGO_SIZE = IMAGE_SIZE * 0.625;

/** The logo rises this far to make room for the wordmark. */
const RISE = 34;
const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);
const INTRO_MS = 560;
const EXIT_MS = 520;

// Keep the native (blank) splash up until the animated one has drawn its first frame. Called at
// import time, before the first render, as expo-splash-screen requires.
void SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 220, fade: true });

interface AnimatedSplashProps {
  /** The app underneath is ready to be shown (the session has been restored). */
  ready: boolean;
  /** The splash has faded out; unmount it. */
  onDone: () => void;
}

/**
 * Launch screen, layered over the app. It opens on the native splash's background; the logo
 * fades and scales in, lifts, and the wordmark rises in beneath it, with a soft halo breathing behind the logo while the session loads. Once the
 * app is ready - and the intro has played - the logo swells slightly as it fades, then the
 * background fades to reveal the first screen, which has already rendered underneath.
 * "Reduce motion" skips every movement and only cross-fades.
 */
export function AnimatedSplash({ ready, onDone }: AnimatedSplashProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [introDone, setIntroDone] = useState(false);
  const started = useRef(false);
  const exiting = useRef(false);

  const appear = useSharedValue(0);
  const lift = useSharedValue(0);
  const words = useSharedValue(0);
  const halo = useSharedValue(0);
  const exit = useSharedValue(0);

  // On the first layout: this frame now matches the native splash, so it can go.
  const startIntro = useCallback(() => {
    if (started.current) return;
    started.current = true;
    SplashScreen.hide();
    if (reduceMotion) {
      appear.value = withTiming(1, { duration: 220 });
      lift.value = 1;
      words.value = 1;
      setIntroDone(true);
      return;
    }
    appear.value = withTiming(1, { duration: 420, easing: EASE_OUT });
    lift.value = withDelay(340, withTiming(1, { duration: INTRO_MS, easing: EASE_OUT }));
    words.value = withDelay(
      480,
      withTiming(1, { duration: INTRO_MS, easing: EASE_OUT }, (finished) => {
        if (finished) runOnJS(setIntroDone)(true);
      }),
    );
    halo.value = withDelay(
      660,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 0 }),
        ),
        -1,
      ),
    );
  }, [reduceMotion, appear, lift, words, halo]);

  useEffect(() => {
    if (!ready || !introDone || exiting.current) return;
    exiting.current = true;
    // A beat for the first screen (and any auth redirect) to settle before it is revealed.
    exit.value = withDelay(
      120,
      withTiming(
        1,
        {
          duration: reduceMotion ? 220 : EXIT_MS,
          easing: Easing.inOut(Easing.quad),
        },
        (finished) => {
          if (finished) runOnJS(onDone)();
        },
      ),
    );
  }, [ready, introDone, reduceMotion, exit, onDone]);

  // The exit runs in two steps so the splash's logo never overlaps the next screen's: the logo
  // and wordmark fade out first, over the still-solid background, then the background fades.
  const containerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0.4, 1], [1, 0], Extrapolation.CLAMP),
  }));
  const contentStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0, 0.45], [1, 0], Extrapolation.CLAMP),
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: appear.value,
    transform: [
      { translateY: -RISE * lift.value },
      { scale: 0.86 + 0.14 * appear.value + 0.12 * Math.min(exit.value / 0.45, 1) },
    ],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - halo.value),
    transform: [{ scale: 1 + 0.45 * halo.value }],
  }));
  const wordsStyle = useAnimatedStyle(() => ({
    opacity: words.value,
    transform: [{ translateY: 14 * (1 - words.value) }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.background }, containerStyle]}
      pointerEvents={ready && introDone ? 'none' : 'auto'}
      onLayout={startIntro}
      accessible
      accessibilityLabel="UniConnect is loading"
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.center, contentStyle]}>
        <Animated.View style={[styles.logoBox, logoStyle]}>
          <Animated.View
            style={[styles.halo, { backgroundColor: colors.brandSoft, borderColor: colors.brand }, haloStyle]}
          />
          <Image source={SPLASH_IMAGE} style={styles.image} contentFit="contain" accessible={false} />
        </Animated.View>

        <Animated.View style={[styles.words, wordsStyle]}>
          <Animated.Text style={[styles.wordmark, { color: colors.foreground }]}>
            Uni
            <Animated.Text style={{ color: colors.brand }}>Connect</Animated.Text>
          </Animated.Text>
          <Animated.Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            VERIFIED ACADEMIC NETWORK
          </Animated.Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 100,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBox: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    borderWidth: 1.5,
  },
  image: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
  },
  // Sits just under the logo's resting place, so the logo and wordmark read as one centred group.
  words: {
    position: 'absolute',
    top: '50%',
    marginTop: LOGO_SIZE / 2 - RISE + 22,
    alignItems: 'center',
  },
  wordmark: {
    fontFamily,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  tagline: {
    fontFamily,
    marginTop: 6,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 2,
  },
});
