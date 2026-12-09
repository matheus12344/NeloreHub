import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

export function AnimalWatermark({ compact = false }: { compact?: boolean }) {
  const [size, setSize] = useState(compact ? 80 : 160);
  return <View pointerEvents="none" style={styles.overlay} onLayout={({ nativeEvent: { layout } }) => {
    const nextSize = Math.max(0, Math.min(layout.width * 0.52, layout.height * 0.7, compact ? 100 : 280));
    setSize(previous => Math.abs(previous - nextSize) < 1 ? previous : nextSize);
  }}>
    <Image source={require('@/assets/images/brand/chancela.png')} accessibilityLabel="Chancela NeloreHub — Acervo protegido" resizeMode="contain" style={{ width: size, height: size, opacity: compact ? 0.22 : 0.32 }} />
  </View>;
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
});
