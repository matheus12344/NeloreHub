import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { Stack, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { ResponsiveContainer } from "@/components/ui/ResponsiveContainer";
import { fetchLeaderboard } from "@/services/quiz/quizStorage";
import { QuizLeaderboardEntry } from "@/services/quiz/quizTypes";

export default function QuizLeaderboardScreen() {
  const [leaderboard, setLeaderboard] = useState<QuizLeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasError, setHasError] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchLeaderboard(50);
      setLeaderboard(data);
      setHasError(false);
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  const top3 = leaderboard.slice(0, 3);
  const remaining = leaderboard.slice(3);

  const getMedalColor = (rank: number) => {
    switch (rank) {
      case 1:
        return "#F59E0B"; // Gold
      case 2:
        return "#CBD5E1"; // Silver
      case 3:
        return "#D97706"; // Bronze
      default:
        return "#64748B";
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1D2E42" />
      <Stack.Screen
        options={{
          headerShown: true,
          headerTitle: "Placar de Líderes",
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
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#D4BA80"
            colors={["#D4BA80"]}
          />
        }
      >
        <ResponsiveContainer>
          <View style={styles.content}>
            {/* Header intro */}
            <View style={styles.headerBox}>
              <Text style={styles.title}>Top Criadores Nelore</Text>
              <Text style={styles.subtitle}>
                O placar mostra a melhor pontuação de cada participante.
              </Text>
            </View>

            {isLoading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#D4BA80" />
                <Text style={styles.loadingText}>Carregando classificações...</Text>
              </View>
            ) : hasError && leaderboard.length === 0 ? (
              <TouchableOpacity accessibilityRole="button" onPress={() => { setIsLoading(true); void loadData(); }} style={styles.emptyBox}>
                <Text accessibilityRole="alert" style={styles.emptyTitle}>Ranking indisponível</Text>
                <Text style={styles.emptyText}>Toque para tentar novamente.</Text>
              </TouchableOpacity>
            ) : leaderboard.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="trophy-outline" size={48} color="#D4BA80" />
                <Text style={styles.emptyTitle}>Seja o primeiro no Placar!</Text>
                <Text style={styles.emptyText}>
                  Nenhum recorde registrado ainda. Inicie o Desafio e garanta o Top 1 da comunidade!
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.push("/quiz/play" as any)}
                  style={styles.playNowBtn}
                >
                  <Text style={styles.playNowBtnText}>Jogar Agora</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {/* Podium Top 3 */}
                {top3.length > 0 && (
                  <View style={styles.podiumRow}>
                    {/* Rank 2 */}
                    {top3[1] && (
                      <Animated.View entering={FadeInDown.delay(100).duration(400)} style={[styles.podiumItem, styles.podiumRank2]}>
                        <View style={[styles.podiumAvatar, { borderColor: "#CBD5E1" }]}>
                          <Text style={[styles.podiumRankBadge, { color: "#CBD5E1" }]}>2º</Text>
                        </View>
                        <Text style={styles.podiumName} numberOfLines={1}>{top3[1].playerName}</Text>
                        <Text style={styles.podiumScore}>{top3[1].score.toLocaleString("pt-BR")}</Text>
                        <Text style={styles.podiumSub}>pts</Text>
                      </Animated.View>
                    )}

                    {/* Rank 1 (Center / Elevated) */}
                    {top3[0] && (
                      <Animated.View entering={FadeInDown.duration(400)} style={[styles.podiumItem, styles.podiumRank1]}>
                        <LinearGradient
                          colors={["rgba(245, 158, 11, 0.2)", "rgba(29, 46, 66, 0.9)"]}
                          style={styles.podiumRank1Gradient}
                        >
                          <View style={[styles.podiumAvatar, { borderColor: "#F59E0B", width: 56, height: 56, borderRadius: 28 }]}>
                            <Ionicons name="trophy" size={24} color="#F59E0B" />
                          </View>
                          <Text style={[styles.podiumName, { fontWeight: "800", color: "#F59E0B" }]} numberOfLines={1}>
                            {top3[0].playerName}
                          </Text>
                          <Text style={[styles.podiumScore, { fontSize: 20, color: "#FFFFFF" }]}>
                            {top3[0].score.toLocaleString("pt-BR")}
                          </Text>
                          <Text style={styles.podiumSub}>pts</Text>
                        </LinearGradient>
                      </Animated.View>
                    )}

                    {/* Rank 3 */}
                    {top3[2] && (
                      <Animated.View entering={FadeInDown.delay(200).duration(400)} style={[styles.podiumItem, styles.podiumRank3]}>
                        <View style={[styles.podiumAvatar, { borderColor: "#D97706" }]}>
                          <Text style={[styles.podiumRankBadge, { color: "#D97706" }]}>3º</Text>
                        </View>
                        <Text style={styles.podiumName} numberOfLines={1}>{top3[2].playerName}</Text>
                        <Text style={styles.podiumScore}>{top3[2].score.toLocaleString("pt-BR")}</Text>
                        <Text style={styles.podiumSub}>pts</Text>
                      </Animated.View>
                    )}
                  </View>
                )}

                {/* Remaining List */}
                <View style={styles.tableCard}>
                  <View style={styles.tableHeaderRow}>
                    <Text style={[styles.tableColRank, styles.tableHeaderLabel]}>POS</Text>
                    <Text style={[styles.tableColName, styles.tableHeaderLabel]}>CRIADOR</Text>
                    <Text style={[styles.tableColScore, styles.tableHeaderLabel]}>PONTOS</Text>
                  </View>

                  {leaderboard.map((entry, index) => {
                    const isTop3 = index < 3;
                    return (
                      <Animated.View
                        key={entry.id || `${index}_entry`}
                        entering={FadeInDown.delay(index * 30).duration(250)}
                      >
                        <View
                          style={[
                            styles.tableRow,
                            isTop3 && { backgroundColor: "rgba(212, 186, 128, 0.05)" },
                          ]}
                        >
                          <View style={styles.tableColRank}>
                            <View
                              style={[
                                styles.rankCircle,
                                { borderColor: getMedalColor(entry.rank) },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.rankCircleText,
                                  { color: getMedalColor(entry.rank) },
                                ]}
                              >
                                {entry.rank}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.tableColName}>
                            <View style={styles.nameRow}>
                              <Text style={styles.playerNameText} numberOfLines={1}>
                                {entry.playerName}
                              </Text>
                              {Boolean(entry.badge) && (
                                <View style={styles.planBadge}>
                                  <Text style={styles.planBadgeText}>{entry.badge}</Text>
                                </View>
                              )}
                            </View>
                            <Text style={styles.playerMetaText}>
                              {entry.questionsAnswered} acertos • {entry.maxStreak}x combo
                            </Text>
                          </View>

                          <View style={styles.tableColScore}>
                            <Text style={styles.playerScoreText}>
                              {entry.score.toLocaleString("pt-BR")}
                            </Text>
                          </View>
                        </View>
                      </Animated.View>
                    );
                  })}
                </View>
              </>
            )}

            {/* Bottom Play CTA */}
            <View style={{ marginTop: 20 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push("/quiz/play" as any)}
                style={styles.playFooterBtn}
              >
                <LinearGradient
                  colors={["#D4BA80", "#D4BA80"]}
                  style={styles.playFooterGradient}
                >
                  <Ionicons name="play" size={20} color="#1D2E42" style={{ marginRight: 6 }} />
                  <Text style={styles.playFooterText}>JOGAR NOVO DESAFIO</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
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
  headerBox: {
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: "#94A3B8",
    lineHeight: 18,
  },
  loadingBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 50,
  },
  loadingText: {
    color: "#D4BA80",
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600",
  },
  emptyBox: {
    backgroundColor: "#1D2E42",
    borderRadius: 16,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.2)",
    marginTop: 10,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 14,
    marginBottom: 6,
  },
  emptyText: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 20,
  },
  playNowBtn: {
    backgroundColor: "#D4BA80",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  playNowBtnText: {
    color: "#1D2E42",
    fontSize: 14,
    fontWeight: "800",
  },
  podiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  podiumItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#1D2E42",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  podiumRank1: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(245, 158, 11, 0.4)",
    padding: 0,
    overflow: "hidden",
    transform: [{ scale: 1.05 }],
  },
  podiumRank1Gradient: {
    width: "100%",
    padding: 14,
    alignItems: "center",
  },
  podiumRank2: {
    borderColor: "rgba(203, 213, 225, 0.3)",
  },
  podiumRank3: {
    borderColor: "rgba(217, 119, 6, 0.3)",
  },
  podiumAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(29, 46, 66, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    marginBottom: 6,
  },
  podiumRankBadge: {
    fontSize: 13,
    fontWeight: "800",
  },
  podiumName: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 2,
    textAlign: "center",
  },
  podiumScore: {
    color: "#D4BA80",
    fontSize: 16,
    fontWeight: "800",
  },
  podiumSub: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "600",
  },
  tableCard: {
    backgroundColor: "#1D2E42",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "rgba(29, 46, 66, 0.7)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.06)",
  },
  tableHeaderLabel: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  tableColRank: {
    width: 42,
    alignItems: "center",
  },
  tableColName: {
    flex: 1,
    paddingHorizontal: 8,
  },
  tableColScore: {
    width: 80,
    alignItems: "flex-end",
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.04)",
  },
  rankCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(29, 46, 66, 0.5)",
  },
  rankCircleText: {
    fontSize: 11,
    fontWeight: "800",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  playerNameText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  planBadge: {
    backgroundColor: "rgba(212, 186, 128, 0.2)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.4)",
  },
  planBadgeText: {
    color: "#D4BA80",
    fontSize: 9,
    fontWeight: "800",
  },
  playerMetaText: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 2,
  },
  playerScoreText: {
    color: "#D4BA80",
    fontSize: 15,
    fontWeight: "800",
  },
  playFooterBtn: {
    borderRadius: 14,
    overflow: "hidden",
  },
  playFooterGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
  },
  playFooterText: {
    color: "#1D2E42",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
});
