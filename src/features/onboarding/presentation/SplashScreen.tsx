import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../core/theme/ThemeProvider';

export function SplashScreen() {
  const { theme } = useAppTheme();
  const pulseAnim = useRef(new Animated.Value(0.92)).current;
  const ringOpacity = useRef(new Animated.Value(0.25)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.75,
            duration: 650,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(pulseAnim, {
            toValue: 0.92,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.25,
            duration: 650,
            useNativeDriver: true,
          }),
        ]),
      ]),
    );

    const progressRun = Animated.timing(progressAnim, {
      toValue: 1,
      duration: 1300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });

    pulseLoop.start();
    progressRun.start();

    return () => {
      pulseLoop.stop();
      progressRun.stop();
    };
  }, [progressAnim, pulseAnim, ringOpacity]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['10%', '100%'],
  });

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.emblemWrapper}>
        <Animated.View
          style={[
            styles.outerRing,
            {
              borderColor: theme.colors.primary,
              opacity: ringOpacity,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        />
        <Animated.View
          style={[
            styles.shieldBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.primary,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View
            style={[styles.lockShackle, { borderColor: theme.colors.positive }]}
          />
          <View
            style={[styles.lockBody, { backgroundColor: theme.colors.primary }]}
          >
            <View
              style={[
                styles.keyhole,
                { backgroundColor: theme.colors.textInverse },
              ]}
            />
          </View>
        </Animated.View>
      </View>

      <Text
        style={[
          theme.typography.titleLarge,
          styles.title,
          { color: theme.colors.textPrimary },
        ]}
      >
        MyVault
      </Text>
      <Text
        style={[
          theme.typography.body,
          styles.subtitle,
          { color: theme.colors.textSecondary },
        ]}
      >
        Opening Your Secure Vault...
      </Text>

      <View
        style={[
          styles.progressTrack,
          { backgroundColor: theme.colors.surfaceElevated },
        ]}
      >
        <Animated.View
          style={[
            styles.progressFill,
            {
              backgroundColor: theme.colors.positive,
              width: progressWidth,
            },
          ]}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emblemWrapper: {
    width: 112,
    height: 112,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  outerRing: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 2,
  },
  shieldBox: {
    width: 82,
    height: 82,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockShackle: {
    width: 22,
    height: 14,
    borderWidth: 3,
    borderBottomWidth: 0,
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    marginBottom: -2,
  },
  lockBody: {
    width: 32,
    height: 24,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyhole: {
    width: 6,
    height: 9,
    borderRadius: 3,
  },
  title: {
    marginBottom: 6,
  },
  subtitle: {
    marginBottom: 24,
  },
  progressTrack: {
    width: 200,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
