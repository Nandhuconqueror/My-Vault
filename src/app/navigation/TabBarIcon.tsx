import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { useAppTheme } from '../../core/theme/ThemeProvider';
import { MainTabParamList } from './types';

interface TabBarIconProps {
  routeName: keyof MainTabParamList;
  color: string;
  focused: boolean;
}

export function TabBarIcon({ routeName, color, focused }: TabBarIconProps) {
  const { theme } = useAppTheme();
  const scaleAnim = useRef(new Animated.Value(focused ? 1.08 : 1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: focused ? 1.08 : 1,
      friction: 6,
      tension: 130,
      useNativeDriver: true,
    }).start();
  }, [focused, scaleAnim]);

  return (
    <Animated.View
      style={[
        styles.pill,
        focused
          ? { backgroundColor: theme.colors.primarySoft }
          : styles.pillInactive,
        {
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      {routeName === 'Home' ? <HomeIcon color={color} /> : null}
      {routeName === 'Cards' ? <CardsIcon color={color} /> : null}
      {routeName === 'Documents' ? <DocumentsIcon color={color} /> : null}
      {routeName === 'Calendar' ? <CalendarIcon color={color} /> : null}
      {routeName === 'Profile' ? <ProfileIcon color={color} /> : null}
    </Animated.View>
  );
}

export function AnimatedTabButton({
  children,
  onPress,
  onLongPress,
  accessibilityState,
  accessibilityLabel,
  testID,
  style,
}: BottomTabBarButtonProps) {
  const { theme } = useAppTheme();
  const pressScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.92,
      friction: 7,
      tension: 160,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 5,
      tension: 150,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityState={accessibilityState}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      android_ripple={{ color: theme.colors.primarySoft, borderless: true }}
      style={style}
    >
      <Animated.View
        style={[styles.buttonInner, { transform: [{ scale: pressScale }] }]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

function HomeIcon({ color }: { color: string }) {
  return (
    <View style={styles.iconBox}>
      <View style={[styles.roof, { borderBottomColor: color }]} />
      <View style={[styles.houseBody, { borderColor: color }]}>
        <View style={[styles.door, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

function CardsIcon({ color }: { color: string }) {
  return (
    <View style={[styles.cardRect, { borderColor: color }]}>
      <View style={[styles.cardStripe, { backgroundColor: color }]} />
      <View style={[styles.cardChip, { backgroundColor: color }]} />
    </View>
  );
}

function DocumentsIcon({ color }: { color: string }) {
  return (
    <View style={[styles.docRect, { borderColor: color }]}>
      <View style={[styles.docLine, { backgroundColor: color }]} />
      <View style={[styles.docLineShort, { backgroundColor: color }]} />
    </View>
  );
}

function CalendarIcon({ color }: { color: string }) {
  return (
    <View style={[styles.calRect, { borderColor: color }]}>
      <View style={[styles.calHeader, { backgroundColor: color }]} />
      <View style={styles.calDots}>
        <View style={[styles.calDot, { backgroundColor: color }]} />
        <View style={[styles.calDot, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

function ProfileIcon({ color }: { color: string }) {
  return (
    <View style={styles.profileBox}>
      <View style={[styles.profileHead, { borderColor: color }]} />
      <View style={[styles.profileShoulders, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillInactive: {
    backgroundColor: 'transparent',
  },
  buttonInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roof: {
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  houseBody: {
    width: 14,
    height: 10,
    borderWidth: 1.8,
    borderTopWidth: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  door: {
    width: 4,
    height: 5,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  cardRect: {
    width: 20,
    height: 14,
    borderWidth: 1.8,
    borderRadius: 3,
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  cardStripe: {
    height: 3,
    marginTop: 2,
    width: '100%',
  },
  cardChip: {
    width: 5,
    height: 3,
    marginLeft: 2,
    borderRadius: 1,
  },
  docRect: {
    width: 16,
    height: 19,
    borderWidth: 1.8,
    borderRadius: 3,
    paddingHorizontal: 3,
    justifyContent: 'center',
    gap: 3,
  },
  docLine: {
    height: 2,
    width: '100%',
    borderRadius: 1,
  },
  docLineShort: {
    height: 2,
    width: '65%',
    borderRadius: 1,
  },
  calRect: {
    width: 18,
    height: 17,
    borderWidth: 1.8,
    borderRadius: 3,
    overflow: 'hidden',
  },
  calHeader: {
    height: 4,
    width: '100%',
  },
  calDots: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  calDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  profileBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  profileHead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.8,
  },
  profileShoulders: {
    width: 15,
    height: 7,
    borderWidth: 1.8,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
});
