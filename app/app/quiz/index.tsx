import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { Stack, router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import { ResponsiveContainer } from "@/components/ui/ResponsiveContainer";
import { getQuizPlayerStats } from "@/services/quiz/quizStorage";
import { QuizEngine } from "@/services/quiz/quizEngine";
import { QuizPlayerStats } from "@/services/quiz/quizTypes";

export default function QuizHomeScreen() {
  const [stats, setStats] = useState<QuizPlayerStats>({
    highScore: 0,
    maxStreak: 0,
    totalGames: 0,
    totalAnswers: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const loadStats = useCallback(async () => {
    try {
      const data = await getQuizPlayerStats();
      setStats(data);
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  const rankInfo = QuizEngine.getPlayerRankTitle(stats.highScore);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1D2E42" />
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: "Desafio NeloreHub",
          headerStyle: { backgroundColor: "#1D2E42" },
          headerTintColor: "#FFFFFF",
          headerLeft: () => (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.back()}
              style={styles.headerBackBtn}
            >
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          ),
          headerRight: () => (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push("/quiz/leaderboard" as any)}
              style={styles.headerRankBtn}
            >
              <Ionicons name="trophy" size={20} color="#D4BA80" />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer>
          <View style={styles.content}>
            {/* Hero Card */}
            <Animated.View
              entering={FadeInDown.duration(400)}
              style={styles.heroCard}
            >
              <LinearGradient
                colors={["#1D2E42", "#1D2E42"]}
                style={styles.heroGradient}
              >
                <View style={styles.heroBadgeRow}>
                  <View style={styles.heroBadge}>
                    <Ionicons name="flame" size={14} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.heroBadgeText}>MODO SOBREVIVÊNCIA</Text>
                  </View>
                  <View style={styles.livesPreview}>
                    <Ionicons name="heart" size={16} color="#EF4444" style={{ marginHorizontal: 1 }} />
                    <Ionicons name="heart" size={16} color="#EF4444" style={{ marginHorizontal: 1 }} />
                    <Ionicons name="heart" size={16} color="#EF4444" style={{ marginHorizontal: 1 }} />
                  </View>
                </View>

                <Text style={styles.heroTitle}>Desafio NeloreHub</Text>
                <Text style={styles.heroSubtitle}>
                  Teste seu conhecimento sobre a Raça Nelore. Responda perguntas sobre pedigree, fotos históricas,  dados dos mais variados exemplares da raça.
                </Text>

                {/* Rules Strip */}
                <View style={styles.rulesStrip}>
                  <View style={styles.ruleItem}>
                    <Ionicons name="heart-outline" size={18} color="#EF4444" />
                    <Text style={styles.ruleLabel}>3 Vidas</Text>
                    <Text style={styles.ruleDesc}>1 erro = 1 perda</Text>
                  </View>
                  <View style={styles.ruleDivider} />
                  <View style={styles.ruleItem}>
                    <Ionicons name="timer-outline" size={18} color="#D4BA80" />
                    <Text style={styles.ruleLabel}>20 Segundos</Text>
                    <Text style={styles.ruleDesc}>Bônus por rapidez</Text>
                  </View>
                  <View style={styles.ruleDivider} />
                  <View style={styles.ruleItem}>
                    <Ionicons name="flash-outline" size={18} color="#38BDF8" />
                    <Text style={styles.ruleLabel}>Combo até 3x</Text>
                    <Text style={styles.ruleDesc}>Multiplica pontos</Text>
                  </View>
                </View>
              </LinearGradient>
            </Animated.View>

            {/* Player Record Card */}
            <Animated.View
              entering={FadeInDown.delay(150).duration(400)}
              style={styles.statsCard}
            >
              <View style={styles.statsHeader}>
                <View>
                  <Text style={styles.statsSubhead}>SEU DESEMPENHO</Text>
                  <Text style={[styles.statsTitle, { color: rankInfo.badgeColor }]}>
                    {rankInfo.title}
                  </Text>
                </View>
                <View style={[styles.trophyCircle, { borderColor: rankInfo.badgeColor }]}>
                  <Ionicons name="medal" size={24} color={rankInfo.badgeColor} />
                </View>
              </View>

              <Text style={styles.rankDescription}>{rankInfo.description}</Text>

              <View style={styles.statGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>
                    {stats.highScore.toLocaleString("pt-BR")}
                  </Text>
                  <Text style={styles.statLabel}>Recorde de Pontos</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.maxStreak}x</Text>
                  <Text style={styles.statLabel}>Maior Combo</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.totalGames}</Text>
                  <Text style={styles.statLabel}>Partidas</Text>
                </View>
              </View>
            </Animated.View>

            {/* Action Buttons */}
            <Animated.View
              entering={FadeInUp.delay(300).duration(400)}
              style={styles.actionsContainer}
            >
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => router.push("/quiz/play" as any)}
                style={styles.playButton}
              >
                <LinearGradient
                  colors={["#D4BA80", "#D4BA80"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.playButtonGradient}
                >
                  <Ionicons name="play" size={22} color="#1D2E42" style={{ marginRight: 8 }} />
                  <Text style={styles.playButtonText}>INICIAR DESAFIO</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/quiz/leaderboard" as any)}
                style={styles.leaderboardButton}
              >
                <Ionicons name="podium-outline" size={20} color="#D4BA80" style={{ marginRight: 8 }} />
                <Text style={styles.leaderboardButtonText}>Ver Placar de Líderes</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </ResponsiveContainer>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#1D2E42",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  content: {
    padding: 16,
  },
  headerBackBtn: {
    padding: 6,
    marginRight: 8,
  },
  headerRankBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(212, 186, 128, 0.12)",
  },
  heroCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.25)",
    marginBottom: 16,
  },
  heroGradient: {
    padding: 20,
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(212, 186, 128, 0.15)",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.3)",
  },
  heroBadgeText: {
    color: "#D4BA80",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  livesPreview: {
    flexDirection: "row",
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 14,
    color: "#94A3B8",
    lineHeight: 20,
    marginBottom: 20,
  },
  rulesStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(29, 46, 66, 0.75)",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.06)",
  },
  ruleItem: {
    flex: 1,
    alignItems: "center",
  },
  ruleDivider: {
    width: 1,
    height: 32,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  ruleLabel: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  ruleDesc: {
    color: "#64748B",
    fontSize: 10,
    marginTop: 2,
  },
  statsCard: {
    backgroundColor: "#1D2E42",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    marginBottom: 20,
  },
  statsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  statsSubhead: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 4,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  trophyCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(29, 46, 66, 0.6)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  rankDescription: {
    color: "#94A3B8",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  statGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(29, 46, 66, 0.6)",
    borderRadius: 12,
    padding: 12,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 2,
  },
  statLabel: {
    color: "#64748B",
    fontSize: 11,
  },
  actionsContainer: {
    gap: 12,
  },
  playButton: {
    borderRadius: 14,
    overflow: "hidden",
    shadowColor: "#D4BA80",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  playButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    paddingHorizontal: 24,
  },
  playButtonText: {
    color: "#1D2E42",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1,
  },
  leaderboardButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.35)",
    backgroundColor: "rgba(212, 186, 128, 0.08)",
  },
  leaderboardButtonText: {
    color: "#D4BA80",
    fontSize: 14,
    fontWeight: "700",
  },
});
