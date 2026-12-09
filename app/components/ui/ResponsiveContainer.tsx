import React, { ReactNode } from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import { useResponsive } from '@/hooks/useResponsive';

interface ResponsiveContainerProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  maxWidth?: number;
  fullWidthOnMobile?: boolean;
}

export function ResponsiveContainer({
  children,
  style,
  maxWidth,
  fullWidthOnMobile = true,
}: ResponsiveContainerProps) {
  const { isMobile, maxContentWidth, horizontalPadding } = useResponsive();

  const containerStyle: ViewStyle = {
    width: '100%',
    maxWidth: maxWidth || maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: isMobile && fullWidthOnMobile ? 0 : horizontalPadding,
  };

  return <View style={[containerStyle, style]}>{children}</View>;
}
