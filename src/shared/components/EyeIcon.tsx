import React from 'react';
import { StyleSheet, View } from 'react-native';

interface EyeIconProps {
  color: string;
  revealed?: boolean;
}

export function EyeIcon({ color, revealed = false }: EyeIconProps) {
  return (
    <View style={styles.box}>
      <View style={[styles.outer, { borderColor: color }]}>
        <View style={[styles.pupil, { backgroundColor: color }]} />
      </View>
      {revealed ? <View style={[styles.slash, { backgroundColor: color }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 24,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  outer: {
    width: 22,
    height: 13,
    borderRadius: 11,
    borderWidth: 1.8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pupil: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  slash: {
    position: 'absolute',
    width: 22,
    height: 2,
    transform: [{ rotate: '-35deg' }],
  },
});
