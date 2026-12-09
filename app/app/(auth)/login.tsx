import { BrandLogo } from '@/components/BrandLogo';
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform, 
  TouchableOpacity, 
  Alert, 
  ScrollView 
} from 'react-native';
import { Link, router } from 'expo-router';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loginUser, requestPasswordReset } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

interface FeedbackState {
  type: 'error' | 'success' | 'info';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const { setUser } = useAuth();

  const handleLogin = async () => {
    setFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setFeedback({
        type: 'error',
        message: 'Por favor, informe seu e-mail cadastrado.',
      });
      return;
    }
    if (!password) {
      setFeedback({
        type: 'error',
        message: 'Por favor, informe sua senha de acesso.',
      });
      return;
    }
    
    setLoading(true);
    const result = await loginUser(cleanEmail, password);
    setLoading(false);

    if (result.user) {
      setUser(result.user);
    } else {
      const errorMsg =
        result.error ||
        'E-mail ou senha incorretos. Verifique suas credenciais de acesso.';
      setFeedback({
        type: 'error',
        message: errorMsg,
        actionLabel: result.requiresPasswordReset ? 'Redefinir Senha' : undefined,
        onAction: result.requiresPasswordReset ? handleForgotPassword : undefined,
      });

      if (Platform.OS !== 'web') {
        Alert.alert('Login Falhou', errorMsg);
      }
    }
  };

  const handleForgotPassword = async () => {
    setFeedback(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback({
        type: 'info',
        message:
          'Informe seu e-mail no campo acima para enviarmos o link oficial de redefinição de senha.',
      });
      return;
    }

    setLoading(true);
    const res = await requestPasswordReset(cleanEmail);
    setLoading(false);

    if (res.success) {
      setFeedback({
        type: 'success',
        message: res.message,
      });
      if (Platform.OS !== 'web') {
        Alert.alert('Instruções Enviadas', res.message);
      }
    } else {
      setFeedback({
        type: 'error',
        message: res.message,
      });
      if (Platform.OS !== 'web') {
        Alert.alert('Aviso', res.message);
      }
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
            
            <View style={{ marginBottom: 24 }}><BrandLogo width={192} /></View>
            <Text style={styles.title}>Bem-vindo de volta</Text>
            <Text style={styles.subtitle}>Acesse sua conta oficial no NeloreHub</Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            {/* Feedback Banner */}
            {feedback && (
              <View
                style={[
                  styles.feedbackCard,
                  feedback.type === 'error' && styles.feedbackCardError,
                  feedback.type === 'success' && styles.feedbackCardSuccess,
                  feedback.type === 'info' && styles.feedbackCardInfo,
                ]}
              >
                <View style={styles.feedbackRow}>
                  <Ionicons
                    name={
                      feedback.type === 'error'
                        ? 'alert-circle'
                        : feedback.type === 'success'
                        ? 'checkmark-circle'
                        : 'information-circle'
                    }
                    size={22}
                    color={
                      feedback.type === 'error'
                        ? '#FF6B6B'
                        : feedback.type === 'success'
                        ? '#4ADE80'
                        : '#D4BA80'
                    }
                    style={{ marginTop: 2, marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.feedbackMessage}>{feedback.message}</Text>
                    {feedback.actionLabel && feedback.onAction && (
                      <TouchableOpacity
                        onPress={feedback.onAction}
                        style={styles.feedbackActionBtn}
                      >
                        <Text style={styles.feedbackActionText}>
                          {feedback.actionLabel} →
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            )}

            <Input 
              label="E-mail" 
              placeholder="seu@email.com" 
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (feedback) setFeedback(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.customInput}
            />

            <View style={styles.passwordContainer}>
              <Input 
                label="Senha de Acesso" 
                placeholder="••••••••" 
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  if (feedback) setFeedback(null);
                }}
                secureTextEntry={!showPassword}
                style={[styles.customInput, { paddingRight: 44 }]}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel={showPassword ? 'Ocultar senha' : 'Ver senha'}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color="rgba(255,255,255,0.6)"
                />
              </TouchableOpacity>
            </View>
            
            <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotBtn}>
              <Text style={styles.forgotPassword}>Esqueceu a senha?</Text>
            </TouchableOpacity>
            
            <Button 
              title={loading ? "Entrando..." : "Entrar"} 
              onPress={handleLogin} 
              variant="secondary"
              disabled={loading}
              style={{ marginTop: 20, height: 52 }} 
            />
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Não tem uma conta? </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text style={styles.footerLink}>Cadastre-se</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    flexGrow: 1,
  },
  header: {
    marginTop: 10,
    marginBottom: 24,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 10,
  },
  logoBadgeText: {
    color: '#1D2E42',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },
  form: {
    marginBottom: 20,
  },
  passwordContainer: {
    position: 'relative',
    justifyContent: 'center',
  },
  eyeBtn: {
    position: 'absolute',
    right: 14,
    top: 38,
    zIndex: 10,
    padding: 4,
  },
  customInput: {
    backgroundColor: '#22364B',
    borderColor: 'rgba(255,255,255,0.15)',
    color: '#FFFFFF',
  },
  feedbackCard: {
    borderRadius: 10,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
  },
  feedbackCardError: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  feedbackCardSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  feedbackCardInfo: {
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderColor: 'rgba(212, 186, 128, 0.4)',
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  feedbackMessage: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  feedbackActionBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  feedbackActionText: {
    color: '#1D2E42',
    fontSize: 12,
    fontWeight: '800',
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: 6,
  },
  forgotPassword: {
    fontSize: 13,
    color: '#D4BA80',
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  footerText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
  },
  footerLink: {
    color: '#D4BA80',
    fontWeight: '800',
    fontSize: 14,
  }
});
