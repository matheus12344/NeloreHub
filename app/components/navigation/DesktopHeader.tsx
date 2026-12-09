import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { router, usePathname } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useResponsive } from '@/hooks/useResponsive';
import { useSubscription } from '@/context/SubscriptionContext';
import { BrandLogo } from '@/components/BrandLogo';

interface NavItem {
  name: string;
  label: string;
  path: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const NAV_ITEMS: NavItem[] = [
  { name: 'index', label: 'Início', path: '/(tabs)', icon: 'home-outline', activeIcon: 'home' },
  { name: 'explore', label: 'Explorar', path: '/(tabs)/explore', icon: 'search-outline', activeIcon: 'search' },
  { name: 'favorites', label: 'Favoritos', path: '/(tabs)/favorites', icon: 'heart-outline', activeIcon: 'heart' },
  { name: 'profile', label: 'Perfil', path: '/(tabs)/profile', icon: 'person-outline', activeIcon: 'person' },
];

export function DesktopHeader() {
  const pathname = usePathname();
  const { maxContentWidth, horizontalPadding } = useResponsive();
  const { tier, theme } = useSubscription();

  const isCurrentActive = (item: NavItem) => {
    if (item.name === 'index') {
      return pathname === '/' || pathname === '/(tabs)' || pathname === '/(tabs)/' || pathname.endsWith('index');
    }
    return pathname.includes(item.name);
  };

  return (
    <View style={styles.headerWrapper}>
      <View style={[styles.headerContainer, { maxWidth: maxContentWidth, paddingHorizontal: horizontalPadding }]}>
        {/* Brand / Logo */}
        <TouchableOpacity
          style={styles.brand}
          activeOpacity={0.8}
          onPress={() => router.push('/(tabs)')}
        >
          <BrandLogo width={160} />
        </TouchableOpacity>

        {/* Center Navigation Links */}
        <View style={styles.navLinks}>
          {NAV_ITEMS.map((item) => {
            const active = isCurrentActive(item);
            return (
              <TouchableOpacity
                key={item.name}
                style={[styles.navItem, active && styles.navItemActive]}
                activeOpacity={0.7}
                onPress={() => router.push(item.path as any)}
              >
                <Ionicons
                  name={active ? item.activeIcon : item.icon}
                  size={18}
                  color={active ? '#D4BA80' : 'rgba(255, 255, 255, 0.7)'}
                />
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Right Actions: Plans & Tier */}
        <View style={styles.rightActions}>
          <TouchableOpacity
            style={styles.plansButton}
            activeOpacity={0.85}
            onPress={() => router.push('/plans')}
          >
            <Ionicons name="sparkles" size={15} color="#D4BA80" />
            <Text style={styles.plansButtonText}>Planos & VIP</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrapper: {
    width: '100%',
    height: 72,
    backgroundColor: '#1D2E42',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    zIndex: 100,
  },
  headerContainer: {
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#D4BA80',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D4BA80',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  brandTextGroup: {
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  brandTitleGold: {
    color: '#D4BA80',
  },
  brandSubtitle: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#D4BA80',
    letterSpacing: 1.2,
    marginTop: 1,
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  navLabelActive: {
    color: '#D4BA80',
    fontWeight: '700',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  plansButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderColor: '#D4BA80',
  },
  plansButtonText: {
    color: '#D4BA80',
    fontSize: 13,
    fontWeight: '700',
  },
});
