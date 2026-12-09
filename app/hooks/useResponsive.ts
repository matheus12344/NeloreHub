import { Platform, useWindowDimensions } from 'react-native';
import { useEffect, useState } from 'react';

export interface ResponsiveInfo {
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isWide: boolean;
  columns: number;
  maxContentWidth: number;
  horizontalPadding: number;
  headerHeight: number;
}

export function useResponsive(): ResponsiveInfo {
  const dimensions = useWindowDimensions();
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  useEffect(() => { setHydrated(true); }, []);
  // Expo exports HTML without a browser viewport. Start web hydration with
  // the same layout, then apply the actual screen size before interaction.
  const width = hydrated ? dimensions.width : 390;
  const height = hydrated ? dimensions.height : 844;

  const isMobile = width < 768;
  const isTablet = width >= 768 && width < 1024;
  const isDesktop = width >= 1024;
  const isWide = width >= 1440;

  const columns = isWide ? 4 : isDesktop ? 3 : isTablet ? 2 : 1;
  const maxContentWidth = isWide ? 1320 : isDesktop ? 1160 : isTablet ? 720 : width;
  const horizontalPadding = isMobile ? 16 : isTablet ? 24 : 32;
  const headerHeight = isMobile ? 60 : 72;

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isWide,
    columns,
    maxContentWidth,
    horizontalPadding,
    headerHeight,
  };
}
