import { Tabs } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { StyleSheet, View, Platform } from 'react-native';
import { useResponsive } from '@/hooks/useResponsive';
import { DesktopHeader } from '@/components/navigation/DesktopHeader';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const isDark = colorScheme === 'dark';
  const { isMobile } = useResponsive();

  return (
    <View style={styles.rootContainer}>
      {!isMobile && <DesktopHeader />}
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: isDark ? '#FFFFFF' : '#1D2E42',
          tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(29, 46, 66,0.5)',
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: isMobile ? {
            position: 'absolute',
            bottom: 25,
            left: 20,
            right: 20,
            elevation: 0,
            height: 65,
            borderRadius: 35,
            borderWidth: 1,
            borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
            borderTopWidth: 1,
            backgroundColor: 'transparent',
            overflow: 'hidden',
            paddingBottom: 0,
          } : {
            display: 'none',
          },
          tabBarItemStyle: {
            justifyContent: 'center',
            alignItems: 'center',
            top: 10
          },
          tabBarBackground: isMobile ? () => (
            <BlurView
              tint={isDark ? "dark" : "light"}
              intensity={80}
              style={StyleSheet.absoluteFill}
            />
          ) : undefined,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Início',
            tabBarIcon: ({ color }) => (
              <Ionicons name="home" size={26} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explorar',
            tabBarIcon: ({ color }) => (
              <Ionicons name="search" size={26} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="favorites"
          options={{
            title: 'Favoritos',
            tabBarIcon: ({ color }) => (
              <Ionicons name="heart" size={26} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            tabBarIcon: ({ color }) => (
              <Ionicons name="person" size={26} color={color} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
});

