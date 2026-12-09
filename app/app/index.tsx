import React, { useState } from 'react';
import { Image, Pressable, PressableProps, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLogo } from '@/components/BrandLogo';
import { useResponsive } from '@/hooks/useResponsive';

const palette = {
  navy: '#1D2E42',
  gold: '#D4BA80',
  goldHover: '#E0C994',
  text: '#F5F3EE',
  secondary: '#B6C1CE',
  border: '#415165',
  raised: '#283C52',
};

function WelcomeAction({ label, primary = false, ...props }: PressableProps & { label: string; primary?: boolean }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      {...props}
      accessibilityRole="link"
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.action,
        primary ? styles.primaryAction : styles.secondaryAction,
        hovered && { backgroundColor: primary ? palette.goldHover : palette.raised },
        focused && { borderColor: palette.text, borderWidth: 2 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text style={[styles.actionText, { color: primary ? palette.navy : palette.text }]}>{label}</Text>
    </Pressable>
  );
}

export default function WelcomeScreen() {
  const { width, height } = useResponsive();
  const insets = useSafeAreaInsets();
  const desktop = width >= 1024;
  const smallPhone = width < 360;
  const pagePadding = desktop ? 48 : width >= 600 ? 40 : 24;
  const photoHeight = desktop
    ? Math.min(672, Math.max(400, height - 264))
    : width >= 600 ? 400 : 304;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="light-content" backgroundColor={palette.navy} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { minHeight: height - insets.top - insets.bottom, paddingHorizontal: pagePadding },
        ]}
      >
        <View style={[styles.page, !desktop && styles.compactPage]}>
          <View style={[styles.header, !desktop && styles.compactHeader]}>
            <BrandLogo width={desktop ? 208 : 176} />
          </View>

          <View style={[styles.hero, !desktop && styles.compactHero]}>
            <View style={[styles.introduction, desktop ? styles.desktopColumn : styles.compactIntroduction]}>
              <Text
                role="heading"
                aria-level={1}
                style={[
                  styles.heading,
                  desktop && width < 1280 && { fontSize: 48, lineHeight: 56 },
                  !desktop && styles.compactHeading,
                  smallPhone && { fontSize: 32, lineHeight: 36 },
                ]}
              >
                {'A história do Nelore,\nanimal por animal'}
              </Text>
              <Text style={[styles.description, !desktop && styles.compactDescription]}>
                Consulte fotos, genealogia e biometria. Conheça as origens de cada animal e salve seus favoritos.
              </Text>

              <View style={[styles.actions, !desktop && styles.compactActions]}>
                <Link href="/(auth)/login" asChild>
                  <WelcomeAction label="Entrar" primary />
                </Link>
                <Link href="/(auth)/register" asChild>
                  <WelcomeAction label="Criar conta" />
                </Link>
              </View>
            </View>

            <View style={[styles.visual, desktop ? styles.desktopColumn : styles.compactVisual]}>
              <Image
                source={require('@/assets/images/hero-nelore.jpg')}
                accessibilityLabel="Exemplar da raça Nelore fotografado de frente"
                resizeMode="cover"
                style={{ width: '100%', height: photoHeight }}
              />
              <View style={styles.caption}>
                <Text style={styles.captionTitle}>Nelore</Text>
                <Text style={styles.captionDescription}>O banco visual da raça</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.navy },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingVertical: 32 },
  page: { width: '100%', maxWidth: 1320, alignSelf: 'center', flexGrow: 1 },
  compactPage: { maxWidth: 560 },
  header: { alignItems: 'flex-start', marginBottom: 32 },
  compactHeader: { marginBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 64, flexGrow: 1, paddingBottom: 16 },
  compactHero: { flexDirection: 'column', alignItems: 'stretch', gap: 40, flexGrow: 0, paddingBottom: 0 },
  desktopColumn: { flex: 1, minWidth: 0 },
  introduction: { paddingVertical: 32 },
  compactIntroduction: { width: '100%', paddingVertical: 0 },
  heading: { color: palette.text, fontSize: 56, lineHeight: 64, fontWeight: '500', letterSpacing: -1.5 },
  compactHeading: { fontSize: 36, lineHeight: 40, letterSpacing: -0.8 },
  description: { color: palette.secondary, fontSize: 18, lineHeight: 28, maxWidth: 432, marginTop: 24 },
  compactDescription: { fontSize: 16, lineHeight: 24, marginTop: 20, maxWidth: 480 },
  actions: { width: '100%', maxWidth: 400, gap: 12, marginTop: 40 },
  compactActions: { maxWidth: '100%', marginTop: 28 },
  action: { minHeight: 52, borderRadius: 8, borderWidth: 1, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  primaryAction: { backgroundColor: palette.gold, borderColor: palette.gold },
  secondaryAction: { backgroundColor: 'transparent', borderColor: palette.border },
  actionText: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  visual: { overflow: 'hidden', borderRadius: 16, backgroundColor: palette.raised },
  compactVisual: { width: '100%' },
  caption: { paddingHorizontal: 24, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  captionTitle: { color: palette.text, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  captionDescription: { color: palette.secondary, fontSize: 12, lineHeight: 20, flexShrink: 1 },
});
