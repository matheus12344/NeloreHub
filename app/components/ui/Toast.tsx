import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { 
  FadeInUp, 
  FadeOutUp, 
  useAnimatedStyle, 
  useSharedValue, 
  withSpring, 
  withSequence, 
  withTiming 
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';

interface ToastProps {
  visible: boolean;
  message: string;
  type?: 'success' | 'info' | 'favorite' | 'error';
  onHide?: () => void;
}

export function Toast({ visible, message, type = 'success', onHide }: ToastProps) {
  const scale = useSharedValue(0.9);

  useEffect(() => {
    if (visible) {
      scale.value = withSequence(
        withTiming(1.05, { duration: 180 }),
        withSpring(1, { damping: 12 })
      );
      const timer = setTimeout(() => {
        onHide?.();
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const animatedScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!visible) return null;

  return (
    <Animated.View 
      entering={FadeInUp.duration(300).springify()} 
      exiting={FadeOutUp.duration(250)} 
      style={styles.wrapper}
    >
      <Animated.View style={[styles.toastContainer, animatedScaleStyle]}>
        <View style={styles.iconCircle}>
          <Ionicons 
            name={type === 'error' ? "alert" : type === 'favorite' ? "heart" : type === 'success' ? "checkmark" : "information"}
            size={16} 
            color={type === 'favorite' || type === 'error' ? "#EF4444" : "#1D2E42"}
          />
        </View>
        <Text style={styles.toastText} numberOfLines={2}>{message}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 54,
    left: 20,
    right: 20,
    zIndex: 9999,
  },
  toastContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(19, 34, 71, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#D4BA80',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#D4BA80',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  toastText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
