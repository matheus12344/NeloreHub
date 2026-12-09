import React from 'react';
import { TouchableOpacity, Text, StyleSheet, TouchableOpacityProps, ActivityIndicator } from 'react-native';
import { Colors } from '@/constants/Colors';
import { Typography } from '@/constants/Typography';
import { useColorScheme } from '@/components/useColorScheme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline';
  loading?: boolean;
  textColor?: string;
}

export function Button({ title, variant = 'primary', loading, style, disabled, textColor: customTextColor, ...rest }: ButtonProps) {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  let backgroundColor = theme.primary;
  let textColor = theme.white;
  let borderColor = 'transparent';

  if (variant === 'secondary') {
    backgroundColor = theme.secondary;
    textColor = theme.primary;
  } else if (variant === 'outline') {
    backgroundColor = 'transparent';
    textColor = theme.primary;
    borderColor = theme.primary;
  }

  if (disabled) {
    backgroundColor = theme.tabIconDefault;
    borderColor = 'transparent';
    textColor = theme.background;
  }

  if (customTextColor) {
    textColor = customTextColor;
  }

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor, borderColor, borderWidth: variant === 'outline' ? 1 : 0 },
        style,
      ]}
      disabled={disabled || loading}
      activeOpacity={0.8}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 48, // Minimum 44px for touch targets
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginVertical: 8,
  },
  text: {
    ...Typography.body,
    fontWeight: 'bold',
  },
});
