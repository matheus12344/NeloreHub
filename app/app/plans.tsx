import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSubscription, type BillingPeriod } from '@/context/SubscriptionContext';
import { useResponsive } from '@/hooks/useResponsive';
import { useAuth } from '@/context/AuthContext';

const offers = [
  { period: 'monthly', title: 'Mensal', price: 'R$ 29,90', unit: '/mês', renewal: 'Renovação automática a cada mês' },
  { period: 'annual', title: 'Anual', price: 'R$ 299,00', unit: '/ano', renewal: 'Renovação automática a cada ano' },
] as const;

const benefits = [
  'Acervo de fotografias, genealogia e biometria dos animais',
  'Favoritos para organizar os exemplares que você acompanha',
  'Acesso antecipado a novos recursos do aplicativo',
  'Canal para relatar bugs e enviar sugestões à equipe',
];

export default function PlansScreen() {
  const { theme, hasAppAccess, accessCheckFailed, startCheckout, refreshSubscription, isLoading } = useSubscription();
  const { signOut } = useAuth();
  const router = useRouter();
  const wasBlocked = useRef(!hasAppAccess);
  useEffect(() => {
    if (wasBlocked.current && hasAppAccess) router.replace('/(tabs)');
  }, [hasAppAccess, router]);
  const { width } = useResponsive();
  const sideBySide = width >= 720;
  const checkoutInProgress = useRef(false);
  const [opening, setOpening] = useState<BillingPeriod | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function selectOffer(period: BillingPeriod) {
    if (checkoutInProgress.current || hasAppAccess) return;
    checkoutInProgress.current = true;
    setOpening(period);
    setError(null);
    try {
      setError(await startCheckout('founder', period));
    } finally {
      checkoutInProgress.current = false;
      setOpening(null);
    }
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{
        title: 'Planos e assinaturas',
        headerStyle: { backgroundColor: theme.primary },
        headerTintColor: '#D4BA80',
        headerBackVisible: hasAppAccess,
        gestureEnabled: hasAppAccess,
      }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          <View style={styles.intro}>
            <Text role="heading" aria-level={1} style={styles.heading}>Sócio-Fundador NeloreHub</Text>
            <Text style={styles.description}>Escolha como pagar pelo acesso ao acervo e participe da evolução do aplicativo.</Text>
          </View>

          {hasAppAccess && (
            <View style={styles.active} accessibilityLiveRegion="polite">
              <Ionicons name="checkmark-circle-outline" size={20} color="#D4BA80" />
              <Text style={styles.activeText}>Seu acesso ao NeloreHub está ativo</Text>
            </View>
          )}

          <View style={[styles.offers, sideBySide && styles.offerRow]}>
            {offers.map((offer) => (
              <View key={offer.period} style={[styles.offer, sideBySide && styles.offerColumn]}>
                <Text role="heading" aria-level={2} style={styles.offerTitle}>{offer.title}</Text>
                <View style={styles.priceLine}>
                  <Text style={styles.price}>{offer.price}</Text>
                  <Text style={styles.unit}>{offer.unit}</Text>
                </View>
                <Text style={styles.renewal}>{offer.renewal}</Text>
                {!hasAppAccess && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: opening !== null, busy: opening === offer.period }}
                    disabled={opening !== null}
                    onPress={() => void selectOffer(offer.period)}
                    style={({ pressed }) => [styles.button, (pressed || opening !== null) && styles.buttonMuted]}
                  >
                    <Text style={styles.buttonText}>
                      {opening === offer.period ? 'Abrindo checkout…' : `Assinar ${offer.title.toLowerCase()}`}
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}
          </View>

          {error && <Text role="alert" style={styles.error}>{error}</Text>}
          {!hasAppAccess && (
            <View style={styles.paymentHelp}>
              <Text style={styles.checkoutNote}>
                Use na Eduzz o mesmo e-mail da sua conta NeloreHub. Esta tela libera o aplicativo quando o pagamento for confirmado.
              </Text>
              {accessCheckFailed && <Text role="alert" style={styles.error}>Não conseguimos verificar a assinatura agora. Tente novamente.</Text>}
              <Pressable accessibilityRole="button" disabled={isLoading} onPress={() => void refreshSubscription()}>
                <Text style={styles.paymentAction}>{isLoading ? 'Verificando pagamento…' : 'Já paguei, verificar acesso'}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void signOut()}>
                <Text style={styles.paymentAction}>Usar outra conta</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.benefits}>
            <Text role="heading" aria-level={2} style={styles.benefitsTitle}>Incluído nas duas opções</Text>
            {benefits.map((benefit) => (
              <View key={benefit} style={styles.benefit}>
                <Ionicons name="checkmark" size={18} color="#D4BA80" />
                <Text style={styles.benefitText}>{benefit}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1D2E42' },
  scroll: { paddingHorizontal: 20, paddingVertical: 32 },
  content: { width: '100%', maxWidth: 864, alignSelf: 'center', gap: 20 },
  intro: { gap: 8 },
  heading: { color: '#F5F3EE', fontSize: 32, lineHeight: 40, fontWeight: '600' },
  description: { color: '#B6C1CE', fontSize: 16, lineHeight: 24 },
  offers: { gap: 16 },
  offerRow: { flexDirection: 'row' },
  offerColumn: { flex: 1, minWidth: 0 },
  offer: { backgroundColor: '#22364B', borderColor: '#415165', borderWidth: 1, borderRadius: 16, padding: 20, gap: 8 },
  offerTitle: { color: '#F5F3EE', fontSize: 18, lineHeight: 24, fontWeight: '600' },
  priceLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  price: { color: '#D4BA80', fontSize: 32, lineHeight: 40, fontWeight: '600' },
  unit: { color: '#B6C1CE', fontSize: 15, lineHeight: 20 },
  renewal: { color: '#B6C1CE', fontSize: 14, lineHeight: 20 },
  button: { backgroundColor: '#D4BA80', minHeight: 48, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 8, marginTop: 12 },
  buttonMuted: { opacity: 0.74 },
  buttonText: { color: '#1D2E42', fontSize: 15, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  active: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#283C52', borderRadius: 8, padding: 12 },
  activeText: { color: '#F5F3EE', fontSize: 15, lineHeight: 20, fontWeight: '600', flex: 1 },
  error: { color: '#FFC1BA', fontSize: 14, lineHeight: 20 },
  checkoutNote: { color: '#B6C1CE', fontSize: 14, lineHeight: 20 },
  paymentHelp: { gap: 12 },
  paymentAction: { color: '#D4BA80', fontSize: 14, lineHeight: 24, paddingVertical: 8 },
  benefits: { gap: 12, borderTopColor: '#415165', borderTopWidth: 1, paddingTop: 20 },
  benefitsTitle: { color: '#F5F3EE', fontSize: 18, lineHeight: 24, fontWeight: '600' },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  benefitText: { color: '#E0E5EB', fontSize: 15, lineHeight: 20, flex: 1 },
});
