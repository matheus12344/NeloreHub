import { BrandLogo } from '@/components/BrandLogo';
import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform, 
  ScrollView, 
  TouchableOpacity,
  Alert 
} from 'react-native';
import { Link, router } from 'expo-router';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { registerUser } from '@/services/api';
import { useAuth } from '@/context/AuthContext';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success' | 'info';
    message: string;
    showLoginAction?: boolean;
  } | null>(null);
  
  const { setUser } = useAuth();

  const handleRegister = async () => {
    setFeedback(null);
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail) {
      const msg = 'Nome completo e e-mail são obrigatórios.';
      setFeedback({ type: 'error', message: msg });
      if (Platform.OS !== 'web') Alert.alert('Erro', msg);
      return;
    }

    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      const msg = 'Informe um e-mail válido.';
      setFeedback({ type: 'error', message: msg });
      if (Platform.OS !== 'web') Alert.alert('Erro', msg);
      return;
    }

    if (!password || password.length < 8) {
      const msg = 'A senha de acesso deve conter no mínimo 8 caracteres.';
      setFeedback({ type: 'error', message: msg });
      if (Platform.OS !== 'web') Alert.alert('Senha Fraca', msg);
      return;
    }
    
    setIsLoading(true);
    const result = await registerUser({
      name: cleanName,
      email: cleanEmail,
      farmName: farmName.trim() || undefined,
      whatsapp: whatsapp.trim() || undefined,
      password
    });
    setIsLoading(false);

    if (result.user) {
      setUser(result.user);
    } else if (result.emailAlreadyExists) {
      const msg =
        result.errorMessage ||
        'Você já possui uma conta cadastrada com este e-mail. Faça login ou utilize um e-mail novo para criar outra conta.';
      setFeedback({
        type: 'error',
        message: msg,
        showLoginAction: true,
      });
      if (Platform.OS !== 'web') {
        Alert.alert('Conta já cadastrada', msg, [
          { text: 'Usar outro e-mail', style: 'cancel' },
          { text: 'Ir para Login', onPress: () => router.replace('/(auth)/login') },
        ]);
      }
    } else if (result.requiresEmailConfirmation) {
      setFeedback({
        type: 'success',
        message: 'Conta criada! Enviamos um e-mail de confirmação. Verifique sua caixa de entrada.',
      });
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Conta Criada',
          'Enviamos um e-mail de confirmação para ativar sua conta. Verifique sua caixa de entrada.',
          [{ text: 'Ir para Login', onPress: () => router.replace('/(auth)/login') }]
        );
      }
    } else {
      const err = result.errorMessage || 'Ocorreu um erro ao criar a conta.';
      setFeedback({ type: 'error', message: err });
      if (Platform.OS !== 'web') Alert.alert('Falha no Cadastro', err);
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
            <Text style={styles.title}>Cadastre sua Pecuária</Text>
            <Text style={styles.subtitle}>Junte-se à maior comunidade de Nelore PO do Brasil</Text>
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
                    {feedback.showLoginAction && (
                      <TouchableOpacity
                        onPress={() => router.replace('/(auth)/login')}
                        style={{ marginTop: 10, alignSelf: 'flex-start' }}
                        activeOpacity={0.8}
                      >
                        <Text style={{ color: '#D4BA80', fontWeight: '700', fontSize: 14, textDecorationLine: 'underline' }}>
                          Entrar na minha conta →
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            )}

            <Input 
              label="Nome Completo / Titular" 
              placeholder="Seu nome" 
              value={name}
              onChangeText={(t) => {
                setName(t);
                if (feedback) setFeedback(null);
              }}
              style={styles.customInput}
            />
            <Input 
              label="Nome da Fazenda / Criatório" 
              placeholder="Ex: Fazenda Santa Maria" 
              value={farmName}
              onChangeText={(t) => {
                setFarmName(t);
                if (feedback) setFeedback(null);
              }}
              style={styles.customInput}
            />
            <Input 
              label="E-mail" 
              placeholder="seu@email.com" 
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (feedback) setFeedback(null);
              }}
              keyboardType="email-address" 
              autoCapitalize="none" 
              style={styles.customInput}
            />
            <Input 
              label="WhatsApp para Contato Comercial" 
              placeholder="(00) 00000-0000" 
              value={whatsapp}
              onChangeText={(t) => {
                setWhatsapp(t);
                if (feedback) setFeedback(null);
              }}
              keyboardType="phone-pad" 
              style={styles.customInput}
            />

            <View style={styles.passwordContainer}>
              <Input 
                label="Senha de Acesso (Mínimo 8 dígitos)" 
                placeholder="••••••••" 
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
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
            
            <Button 
              title={isLoading ? "Criando..." : "Criar Minha Conta"} 
              onPress={handleRegister} 
              variant="secondary"
              disabled={isLoading}
              style={{ marginTop: 24, height: 52 }} 
            />
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Já possui uma conta? </Text>
            <Link href="/(auth)/login" asChild>
              <TouchableOpacity>
                <Text style={styles.footerLink}>Entrar</Text>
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
    marginBottom: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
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
    alignItems: 'center',
  },
  feedbackMessage: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    flex: 1,
  },
  customInput: {
    backgroundColor: '#22364B',
    borderColor: 'rgba(255,255,255,0.15)',
    color: '#FFFFFF',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20,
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
