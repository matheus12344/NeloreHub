import { resolveApiUrl as resolveApiUrl } from '@/services/apiUrl';
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { supabase } from "@/services/supabase";
import { QuizCatalogAnimal, QuizLeaderboardEntry, QuizPlayerStats } from "./quizTypes";

const STATS_KEY = "nelorehub_quiz_stats_v1";

const API_URL = resolveApiUrl();

// Cross-platform key-value storage
async function getStorageItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setStorageItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage quota errors
    }
    return;
  }
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // fallback
  }
}

// ---------------------------------------------------------------------------
// Local Player Stats
// ---------------------------------------------------------------------------
export async function getQuizPlayerStats(): Promise<QuizPlayerStats> {
  try {
    const raw = await getStorageItem(STATS_KEY);
    if (!raw) {
      return {
        highScore: 0,
        maxStreak: 0,
        totalGames: 0,
        totalAnswers: 0,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      highScore: Number(parsed.highScore) || 0,
      maxStreak: Number(parsed.maxStreak) || 0,
      totalGames: Number(parsed.totalGames) || 0,
      totalAnswers: Number(parsed.totalAnswers) || 0,
      lastPlayedAt: parsed.lastPlayedAt,
    };
  } catch {
    return {
      highScore: 0,
      maxStreak: 0,
      totalGames: 0,
      totalAnswers: 0,
    };
  }
}

export async function saveQuizGameResult(
  score: number,
  maxStreak: number,
  questionsAnswered: number
): Promise<{ isNewHighScore: boolean; stats: QuizPlayerStats }> {
  const current = await getQuizPlayerStats();
  const isNewHighScore = score > current.highScore;

  const updated: QuizPlayerStats = {
    highScore: Math.max(current.highScore, score),
    maxStreak: Math.max(current.maxStreak, maxStreak),
    totalGames: current.totalGames + 1,
    totalAnswers: current.totalAnswers + questionsAnswered,
    lastPlayedAt: new Date().toISOString(),
  };

  await setStorageItem(STATS_KEY, JSON.stringify(updated));
  return { isNewHighScore, stats: updated };
}

// ---------------------------------------------------------------------------
// API: Catalog Fetching
// ---------------------------------------------------------------------------
export async function fetchQuizCatalog(): Promise<QuizCatalogAnimal[]> {
  // Consulta direta via Supabase RPC get_catalog_animals (rápido, oficial e sem depender de servidor secundário)
  try {
    const { data, error } = await supabase.rpc("get_catalog_animals", {
      p_search: null,
      p_category: null,
      p_lineage: null,
      p_breeder_id: null,
      p_limit: 300,
      p_offset: 0,
    });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((item: any) => ({
        id: item.id,
        name: item.name,
        alternativeName: item.alternativeName,
        rgd: item.rgd,
        lineage: item.lineage,
        category: item.category,
        imageUrl: item.imageUrl,
        race: item.race,
        breeder: item.breeder,
        genealogy: item.genealogy,
        awards: item.awards,
      }));
    }
  } catch (rpcErr) {
    console.warn("Quiz: erro no RPC de catálogo do Supabase:", rpcErr);
  }

  // Fallback para API Next.js apenas se houver endpoint remoto configurado explicitamente
  const customApiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (customApiUrl && !customApiUrl.includes("localhost:3000")) {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return [];
      const res = await fetch(`${API_URL}/api/quiz/catalog`, {
        method: "GET",
        headers: { Accept: "application/json", Authorization: `Bearer ${session.access_token}` },
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.animals) && data.animals.length > 0) {
          return data.animals;
        }
      }
    } catch {
      // silencioso
    }
  }

  return [];
}

// ---------------------------------------------------------------------------
// API: Submit Score
// ---------------------------------------------------------------------------
export async function submitQuizScore(
  score: number,
  questionsAnswered: number,
  maxStreak: number,
  playerName?: string
): Promise<{ success: boolean; rank?: number | null; result?: "hidden" | "new_record" | "personal_best_kept"; error?: string }> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { success: false, error: "Entre na sua conta para registrar a pontuação." };
    const fallbackName = session.user.user_metadata?.name;
    const response = await fetch(`${API_URL}/api/quiz/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({
        score, questionsAnswered, maxStreak,
        playerName: playerName?.trim() || (typeof fallbackName === "string" ? fallbackName : undefined),
      }),
    });
    const data = await response.json();
    if (response.ok && data.success) return { success: true, rank: data.rank, result: data.result };
    return { success: false, error: data.error || "Não foi possível registrar a pontuação." };
  } catch {
    return { success: false, error: "Não foi possível registrar a pontuação. Tente novamente." };
  }
}

// ---------------------------------------------------------------------------
// API: Leaderboard
// ---------------------------------------------------------------------------
export async function fetchLeaderboard(limit = 50): Promise<QuizLeaderboardEntry[]> {
  try {
    const { data, error } = await supabase
      .from("QuizScore")
      .select("id, playerName, score, questionsAnswered, maxStreak, createdAt")
      .order("score", { ascending: false })
      .order("createdAt", { ascending: true })
      .order("id", { ascending: true })
      .limit(limit);

    if (!error && Array.isArray(data)) {
      return data.map((item: any, index: number) => ({
        rank: index + 1,
        id: String(item.id),
        playerName: String(item.playerName || "Criador"),
        score: Number(item.score) || 0,
        questionsAnswered: Number(item.questionsAnswered) || 0,
        maxStreak: Number(item.maxStreak) || 0,
        createdAt: String(item.createdAt || new Date().toISOString()),
      }));
    } else if (error) {
      console.warn("Quiz: erro na consulta QuizScore no Supabase:", error.message);
    }
  } catch (err) {
    console.warn("Quiz: erro ao buscar leaderboard no Supabase:", err);
  }
  throw new Error("Não foi possível carregar o ranking.");
}

