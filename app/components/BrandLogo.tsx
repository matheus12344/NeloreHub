import React from 'react';
import { Image } from 'react-native';

export function BrandLogo({ variant = 'horizontal', width = 192 }: { variant?: 'horizontal' | 'principal'; width?: number }) {
  const principal = variant === 'principal';
  return <Image source={principal ? require('@/assets/images/brand/principal.png') : require('@/assets/images/brand/horizontal.png')} resizeMode="contain" accessibilityLabel="NeloreHub — O banco visual da raça" style={{ width, height: width * (principal ? 688 / 480 : 367 / 960) }} />;
}
