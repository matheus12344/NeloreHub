import { AnimalWatermark } from '@/components/AnimalWatermark';
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  TextInput,
  Modal,
} from "react-native";
import { Stack, router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { ResponsiveContainer } from "@/components/ui/ResponsiveContainer";
import { QuizEngine } from "@/services/quiz/quizEngine";
import { QuizCatalogAnimal, QuizQuestion } from "@/services/quiz/quizTypes";
import { fetchQuizCatalog, saveQuizGameResult, submitQuizScore } from "@/services/quiz/quizStorage";
import { useAuth } from "@/context/AuthContext";
import { AnimalPhotoViewerModal } from "@/components/AnimalPhotoViewerModal";

const QUESTION_TIMEOUT_SECONDS = 20;

export default function QuizPlayScreen() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<QuizCatalogAnimal[]>([]);
  const [engine, setEngine] = useState<QuizEngine | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  // Game state
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion | null>(null);

  // Round interactive state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerLocked, setIsAnswerLocked] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(QUESTION_TIMEOUT_SECONDS);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false);

  // Submission state
  const [playerNameInput, setPlayerNameInput] = useState("");
  const [isSubmittingScore, setIsSubmittingScore] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [achievedRank, setAchievedRank] = useState<number | null>(null);
  const [scoreNotice, setScoreNotice] = useState("");

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerProgress = useSharedValue(1);

  // Load catalog on mount
  useEffect(() => {
    let mounted = true;
    async function load() {
      setIsLoadingCatalog(true);
      try {
        const animals = await fetchQuizCatalog();
        if (mounted && animals.length > 0) {
          setCatalog(animals);
          const newEngine = new QuizEngine(animals);
          setEngine(newEngine);
          const firstQ = newEngine.getNextQuestion(0);
          setCurrentQuestion(firstQ);
        }
      } catch (err) {
        console.error("Erro ao iniciar motor do quiz:", err);
      } finally {
        if (mounted) setIsLoadingCatalog(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  // Pre-fill player name from user
  useEffect(() => {
    if (user?.email) {
      setPlayerNameInput(user.email.split("@")[0]);
    } else {
      setPlayerNameInput("Criador");
    }
  }, [user]);

  // Handle timer countdown
  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleTimeExpired = useCallback(() => {
    if (isAnswerLocked || isGameOver || !currentQuestion) return;

    setIsAnswerLocked(true);
    setStreak(0);
    const newLives = lives - 1;
    setLives(newLives);

    if (newLives <= 0) {
      setTimeout(() => {
        finishGame(score, maxStreak, questionsAnswered);
      }, 1800);
    } else {
      setTimeout(() => {
        nextQuestion();
      }, 2000);
    }
  }, [isAnswerLocked, isGameOver, currentQuestion, lives, score, maxStreak, questionsAnswered]);

  const startTimer = useCallback(() => {
    stopTimer();
    setTimeRemaining(QUESTION_TIMEOUT_SECONDS);
    timerProgress.value = 1;
    timerProgress.value = withTiming(0, {
      duration: QUESTION_TIMEOUT_SECONDS * 1000,
      easing: Easing.linear,
    });

    const startTs = Date.now();
    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTs) / 1000);
      const remaining = Math.max(0, QUESTION_TIMEOUT_SECONDS - elapsed);
      setTimeRemaining(remaining);

      if (remaining <= 0) {
        stopTimer();
        handleTimeExpired();
      }
    }, 500);
  }, [stopTimer, handleTimeExpired, timerProgress]);

  // Restart timer on new question
  useEffect(() => {
    if (currentQuestion && !isGameOver && !isAnswerLocked) {
      startTimer();
    }
    return () => stopTimer();
  }, [currentQuestion, isGameOver, isAnswerLocked, startTimer, stopTimer]);

  // Fechar tela cheia caso o tempo expire ou jogo acabe
  useEffect(() => {
    if (isAnswerLocked || isGameOver) {
      setIsPhotoViewerOpen(false);
    }
  }, [isAnswerLocked, isGameOver]);

  const finishGame = async (finalScore: number, finalMaxStreak: number, finalQuestions: number) => {
    stopTimer();
    setIsGameOver(true);
    try {
      await saveQuizGameResult(finalScore, finalMaxStreak, finalQuestions);
    } catch {
      // ignore
    }
  };

  const nextQuestion = () => {
    if (!engine) return;
    try {
      const nextQ = engine.getNextQuestion(streak);
      setSelectedOption(null);
      setIsAnswerLocked(false);
      setCurrentQuestion(nextQ);
    } catch {
      // Fallback: catalog error
      finishGame(score, maxStreak, questionsAnswered);
    }
  };

  const handleSelectOption = (option: string) => {
    if (isAnswerLocked || isGameOver || !currentQuestion) return;

    stopTimer();
    setIsAnswerLocked(true);
    setSelectedOption(option);

    const isCorrect = option.trim() === currentQuestion.correctAnswer.trim();
    const updatedAnswered = questionsAnswered + 1;
    setQuestionsAnswered(updatedAnswered);

    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      const nextMaxStreak = Math.max(maxStreak, nextStreak);
      setMaxStreak(nextMaxStreak);

      const { totalPoints } = QuizEngine.calculateQuestionScore(timeRemaining, nextStreak);
      const updatedScore = score + totalPoints;
      setScore(updatedScore);

      setTimeout(() => {
        nextQuestion();
      }, 1400);
    } else {
      setStreak(0);
      const updatedLives = lives - 1;
      setLives(updatedLives);

      if (updatedLives <= 0) {
        setTimeout(() => {
          finishGame(score, maxStreak, updatedAnswered);
        }, 1800);
      } else {
        setTimeout(() => {
          nextQuestion();
        }, 2200);
      }
    }
  };

  const handleRestartGame = () => {
    if (!engine) return;
    engine.resetSession();
    setLives(3);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setQuestionsAnswered(0);
    setSelectedOption(null);
    setIsAnswerLocked(false);
    setIsGameOver(false);
    setSubmitSuccess(false);
    setAchievedRank(null);
    setScoreNotice("");
    const firstQ = engine.getNextQuestion(0);
    setCurrentQuestion(firstQ);
  };

  const handleSubmitScore = async () => {
    if (isSubmittingScore || submitSuccess) return;
    setIsSubmittingScore(true);
    setScoreNotice("");
    try {
      const res = await submitQuizScore(
        score,
        questionsAnswered,
        maxStreak,
        playerNameInput.trim() || undefined
      );
      if (res.success) {
        setSubmitSuccess(true);
        setAchievedRank(res.rank ?? null);
        setScoreNotice(res.result === "personal_best_kept"
          ? "Seu recorde anterior foi mantido."
          : res.result === "hidden" ? "Partida concluída." : "Novo recorde registrado!");
      } else {
        setScoreNotice(res.error || "Não foi possível registrar a pontuação.");
      }
    } catch {
      setScoreNotice("Não foi possível registrar a pontuação. Tente novamente.");
    } finally {
      setIsSubmittingScore(false);
    }
  };

  // Animated styles for timer bar
  const animatedTimerStyle = useAnimatedStyle(() => {
    return {
      width: `${timerProgress.value * 100}%`,
      backgroundColor:
        timeRemaining <= 5
          ? "#EF4444"
          : timeRemaining <= 10
          ? "#F59E0B"
          : "#D4BA80",
    };
  });

  const comboMultiplier = streak >= 10 ? 3.0 : streak >= 6 ? 2.0 : streak >= 3 ? 1.5 : 1.0;
  const rankInfo = QuizEngine.getPlayerRankTitle(score);

  if (isLoadingCatalog) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#D4BA80" />
        <Text style={styles.loadingText}>Preparando o Desafio NeloreHub...</Text>
      </SafeAreaView>
    );
  }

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
              style={{ padding: 6, marginRight: 8 }}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          ),
          headerRight: () => (
            <View style={styles.headerComboBadge}>
              <Ionicons name="flash" size={14} color="#D4BA80" style={{ marginRight: 2 }} />
              <Text style={styles.headerComboText}>{comboMultiplier}x</Text>
            </View>
          ),
        }}
      />

      {/* Top HUD: Lives, Timer, Score */}
      <View style={styles.topHud}>
        <View style={styles.hudRow}>
          {/* Hearts */}
          <View style={styles.livesContainer}>
            {[1, 2, 3].map((heartIndex) => (
              <Ionicons
                key={heartIndex}
                name={heartIndex <= lives ? "heart" : "heart-dislike"}
                size={22}
                color={heartIndex <= lives ? "#EF4444" : "#475569"}
                style={{ marginRight: 3 }}
              />
            ))}
          </View>

          {/* Current Score */}
          <View style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>PONTUAÇÃO</Text>
            <Text style={styles.scoreValue}>{score.toLocaleString("pt-BR")}</Text>
          </View>

          {/* Streak */}
          <View style={styles.streakContainer}>
            <Text style={styles.streakLabel}>COMBO</Text>
            <Text style={[styles.streakValue, streak >= 3 && { color: "#D4BA80" }]}>
              {streak}🔥
            </Text>
          </View>
        </View>

        {/* Timer Bar */}
        <View style={styles.timerTrack}>
          <Animated.View style={[styles.timerFill, animatedTimerStyle]} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ResponsiveContainer>
          {currentQuestion && (
            <View style={styles.questionContainer}>
              {/* Category Badge */}
              <View style={styles.categoryBadgeRow}>
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>
                    {currentQuestion.categoryLabel.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.timerSecondsText}>
                  ⏱️ {timeRemaining}s
                </Text>
              </View>

              {/* Photo Display if Question has an Image */}
              {Boolean(currentQuestion.imageUrl) && (
                <Animated.View
                  entering={FadeIn.duration(300)}
                  style={styles.imageCard}
                >
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setIsPhotoViewerOpen(true)}
                    style={styles.imageTouchArea}
                    accessibilityLabel="Toque para ver a imagem completa em tela cheia com proteção"
                  >
                    <Image
                      source={{ uri: currentQuestion.imageUrl || "" }}
                      style={styles.questionImage}
                      resizeMode="cover"
                    />
                    <AnimalWatermark />
                    <LinearGradient
                      colors={["transparent", "rgba(29, 46, 66, 0.85)"]}
                      style={styles.imageOverlay}
                    />

                    {/* Escudo transparente sobre a imagem */}
                    <View style={StyleSheet.absoluteFill} pointerEvents="auto" />

                    {/* Badge flutuante de Marca D'Água / Acervo Protegido */}
                    <View style={styles.cardWatermarkBadge} pointerEvents="none">
                      <Ionicons name="shield-checkmark" size={11} color="#D4BA80" style={{ marginRight: 4 }} />
                      <Text style={styles.cardWatermarkText}>ACERVO PROTEGIDO</Text>
                    </View>

                    {/* Botão flutuante de expandir para Tela Cheia */}
                    <View style={styles.expandHintBadge} pointerEvents="none">
                      <Ionicons name="scan-outline" size={12} color="#D4BA80" style={{ marginRight: 5 }} />
                      <Text style={styles.expandHintText}>Toque para Tela Cheia</Text>
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              )}

              {/* Question Prompt */}
              <Text style={styles.questionPrompt}>{currentQuestion.prompt}</Text>

              {/* Options */}
              <View style={styles.optionsList}>
                {currentQuestion.options.map((option, index) => {
                  const isSelected = selectedOption === option;
                  const isCorrect = option.trim() === currentQuestion.correctAnswer.trim();

                  let buttonBg = "#1D2E42";
                  let borderColor = "rgba(255, 255, 255, 0.1)";
                  let textColor = "#FFFFFF";

                  if (isAnswerLocked) {
                    if (isCorrect) {
                      buttonBg = "rgba(16, 185, 129, 0.25)";
                      borderColor = "#10B981";
                      textColor = "#34D399";
                    } else if (isSelected && !isCorrect) {
                      buttonBg = "rgba(239, 68, 68, 0.25)";
                      borderColor = "#EF4444";
                      textColor = "#F87171";
                    } else {
                      buttonBg = "rgba(29, 46, 66, 0.5)";
                      textColor = "#64748B";
                    }
                  }

                  return (
                    <Animated.View
                      key={`${currentQuestion.id}_${index}`}
                      entering={FadeInDown.delay(index * 60).duration(300)}
                    >
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={isAnswerLocked}
                        onPress={() => handleSelectOption(option)}
                        style={[
                          styles.optionButton,
                          { backgroundColor: buttonBg, borderColor },
                        ]}
                      >
                        <View style={styles.optionLetterBadge}>
                          <Text style={styles.optionLetterText}>
                            {String.fromCharCode(65 + index)}
                          </Text>
                        </View>
                        <Text style={[styles.optionText, { color: textColor }]}>
                          {option}
                        </Text>
                        {isAnswerLocked && isCorrect && (
                          <Ionicons name="checkmark-circle" size={22} color="#10B981" />
                        )}
                        {isAnswerLocked && isSelected && !isCorrect && (
                          <Ionicons name="close-circle" size={22} color="#EF4444" />
                        )}
                      </TouchableOpacity>
                    </Animated.View>
                  );
                })}
              </View>

              {/* Feedback Explanation */}
              {isAnswerLocked && (
                <Animated.View entering={FadeIn.duration(300)} style={styles.feedbackCard}>
                  <Ionicons
                    name={
                      selectedOption?.trim() === currentQuestion.correctAnswer.trim()
                        ? "checkmark-circle"
                        : "information-circle"
                    }
                    size={20}
                    color={
                      selectedOption?.trim() === currentQuestion.correctAnswer.trim()
                        ? "#10B981"
                        : "#D4BA80"
                    }
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.feedbackText}>{currentQuestion.explanation}</Text>
                </Animated.View>
              )}
            </View>
          )}
        </ResponsiveContainer>
      </ScrollView>

      {/* GAME OVER MODAL */}
      <Modal
        visible={isGameOver}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.modalBackdrop}>
          <Animated.View entering={ZoomIn.duration(400)} style={styles.modalContent}>
            <LinearGradient
              colors={["#1D2E42", "#1D2E42"]}
              style={styles.modalGradient}
            >
              <View style={[styles.modalTrophyBadge, { borderColor: rankInfo.badgeColor }]}>
                <Ionicons name="trophy" size={36} color={rankInfo.badgeColor} />
              </View>

              <Text style={styles.modalGameOverTitle}>FIM DE PARTIDA</Text>
              <Text style={[styles.modalRankTitle, { color: rankInfo.badgeColor }]}>
                {rankInfo.title}
              </Text>
              <Text style={styles.modalRankDesc}>{rankInfo.description}</Text>

              {/* Final Stats Grid */}
              <View style={styles.modalStatsGrid}>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatValue}>{score.toLocaleString("pt-BR")}</Text>
                  <Text style={styles.modalStatLabel}>Pontos</Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatValue}>{questionsAnswered}</Text>
                  <Text style={styles.modalStatLabel}>Respostas</Text>
                </View>
                <View style={styles.modalStatBox}>
                  <Text style={styles.modalStatValue}>{maxStreak}x</Text>
                  <Text style={styles.modalStatLabel}>Maior Combo</Text>
                </View>
              </View>

              {/* Leaderboard Submission Box */}
              <View style={styles.submitSection}>
                {submitSuccess ? (
                  <View style={styles.submitSuccessRow}>
                    <Ionicons name="checkmark-circle" size={24} color="#10B981" style={{ marginRight: 6 }} />
                    <Text style={styles.submitSuccessText}>
                      {scoreNotice} {achievedRank ? `Classificação: #${achievedRank}` : ""}
                    </Text>
                  </View>
                ) : (
                  <View>
                    <Text style={styles.inputLabel}>Nome para o Placar Global:</Text>
                    <View style={styles.inputRow}>
                      <TextInput
                        value={playerNameInput}
                        onChangeText={setPlayerNameInput}
                        placeholder="Seu nome ou apelido"
                        placeholderTextColor="#64748B"
                        maxLength={30}
                        style={styles.nameInput}
                      />
                      <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={isSubmittingScore}
                        onPress={handleSubmitScore}
                        style={styles.submitBtn}
                      >
                        {isSubmittingScore ? (
                          <ActivityIndicator size="small" color="#1D2E42" />
                        ) : (
                          <Text style={styles.submitBtnText}>Salvar</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                    {scoreNotice && <Text accessibilityRole="alert" style={{ color: "#FCA5A5", marginTop: 8 }}>{scoreNotice}</Text>}
                  </View>
                )}
              </View>

              {/* Modal Buttons */}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleRestartGame}
                  style={styles.restartButton}
                >
                  <LinearGradient
                    colors={["#D4BA80", "#D4BA80"]}
                    style={styles.restartGradient}
                  >
                    <Ionicons name="refresh" size={20} color="#1D2E42" style={{ marginRight: 6 }} />
                    <Text style={styles.restartText}>Jogar Novamente</Text>
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setIsGameOver(false);
                    router.push("/quiz/leaderboard" as any);
                  }}
                  style={styles.modalLeaderboardButton}
                >
                  <Ionicons name="podium-outline" size={18} color="#D4BA80" style={{ marginRight: 6 }} />
                  <Text style={styles.modalLeaderboardText}>Ver Ranking Global</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </Animated.View>
        </View>
      </Modal>

      {/* Visualizador de Foto em Tela Cheia com Proteção e Marca D'Água */}
      {Boolean(currentQuestion?.imageUrl) && (
        <AnimalPhotoViewerModal
          visible={isPhotoViewerOpen}
          onClose={() => setIsPhotoViewerOpen(false)}
          images={currentQuestion?.imageUrl ? [currentQuestion.imageUrl] : []}
          animalName="Identificação Visual"
          headerBadge={`⏱️ ${timeRemaining}s`}
          footerHint="Desafio NeloreHub • Observe as características morfológicas do exemplar"
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#1D2E42",
  },
  centerContainer: {
    flex: 1,
    backgroundColor: "#1D2E42",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  loadingText: {
    color: "#D4BA80",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 16,
  },
  headerComboBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(212, 186, 128, 0.15)",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.3)",
  },
  headerComboText: {
    color: "#D4BA80",
    fontSize: 12,
    fontWeight: "800",
  },
  topHud: {
    backgroundColor: "#1D2E42",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  hudRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  livesContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  scoreContainer: {
    alignItems: "center",
  },
  scoreLabel: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  scoreValue: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  streakContainer: {
    alignItems: "flex-end",
  },
  streakLabel: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "700",
  },
  streakValue: {
    color: "#94A3B8",
    fontSize: 16,
    fontWeight: "800",
  },
  timerTrack: {
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    width: "100%",
    overflow: "hidden",
  },
  timerFill: {
    height: "100%",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  questionContainer: {
    padding: 16,
  },
  categoryBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  categoryBadge: {
    backgroundColor: "rgba(212, 186, 128, 0.15)",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.25)",
  },
  categoryBadgeText: {
    color: "#D4BA80",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  timerSecondsText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "600",
  },
  imageCard: {
    borderRadius: 16,
    overflow: "hidden",
    height: 220,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: "rgba(212, 186, 128, 0.35)",
    backgroundColor: "#1D2E42",
    position: "relative",
  },
  imageTouchArea: {
    width: "100%",
    height: "100%",
    position: "relative",
  },
  questionImage: {
    width: "100%",
    height: "100%",
  },
  imageOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 70,
  },
  cardWatermarkBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(29, 46, 66, 0.88)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.4)",
    zIndex: 10,
  },
  cardWatermarkText: {
    color: "#D4BA80",
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  expandHintBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(29, 46, 66, 0.88)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.45)",
    zIndex: 10,
  },
  expandHintText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  questionPrompt: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 26,
    marginBottom: 20,
  },
  optionsList: {
    gap: 12,
  },
  optionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  optionLetterBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  optionLetterText: {
    color: "#D4BA80",
    fontSize: 13,
    fontWeight: "700",
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
  },
  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(29, 46, 66, 0.95)",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.3)",
    marginTop: 16,
  },
  feedbackText: {
    flex: 1,
    color: "#E2E8F0",
    fontSize: 13,
    lineHeight: 18,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 440,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.3)",
  },
  modalGradient: {
    padding: 24,
    alignItems: "center",
  },
  modalTrophyBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(29, 46, 66, 0.8)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    marginBottom: 14,
  },
  modalGameOverTitle: {
    color: "#EF4444",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 4,
  },
  modalRankTitle: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
    textAlign: "center",
  },
  modalRankDesc: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
  },
  modalStatsGrid: {
    flexDirection: "row",
    backgroundColor: "rgba(29, 46, 66, 0.7)",
    borderRadius: 12,
    padding: 14,
    width: "100%",
    marginBottom: 20,
  },
  modalStatBox: {
    flex: 1,
    alignItems: "center",
  },
  modalStatValue: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 2,
  },
  modalStatLabel: {
    color: "#64748B",
    fontSize: 11,
  },
  submitSection: {
    width: "100%",
    marginBottom: 20,
  },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 12,
    marginBottom: 6,
    fontWeight: "600",
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
  },
  nameInput: {
    flex: 1,
    backgroundColor: "rgba(29, 46, 66, 0.8)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#FFFFFF",
    fontSize: 14,
  },
  submitBtn: {
    backgroundColor: "#D4BA80",
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnText: {
    color: "#1D2E42",
    fontSize: 13,
    fontWeight: "700",
  },
  submitSuccessRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  submitSuccessText: {
    color: "#34D399",
    fontSize: 13,
    fontWeight: "600",
  },
  modalActions: {
    width: "100%",
    gap: 10,
  },
  restartButton: {
    borderRadius: 12,
    overflow: "hidden",
  },
  restartGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
  },
  restartText: {
    color: "#1D2E42",
    fontSize: 15,
    fontWeight: "800",
  },
  modalLeaderboardButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(212, 186, 128, 0.3)",
  },
  modalLeaderboardText: {
    color: "#D4BA80",
    fontSize: 14,
    fontWeight: "700",
  },
});
