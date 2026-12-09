import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useAuth } from '@/context/AuthContext';

export interface AnimalComment {
  id: string;
  authorName: string;
  authorRole?: string;
  avatarColor?: string;
  text: string;
  createdAt: string;
  likes: number;
  hasLiked?: boolean;
}

interface AnimalCommentsSectionProps {
  animalId: string;
  animalName?: string;
  accentColor?: string;
  cardBorder?: string;
}

async function getStorageComments(animalId: string): Promise<AnimalComment[]> {
  const key = `nelorehub_comments_v1_${animalId}`;
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        raw = window.localStorage.getItem(key);
      }
    } else {
      raw = await SecureStore.getItemAsync(key);
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Purga e ignora qualquer resíduo anterior de dados fictícios/seed
    const genuineComments = parsed.filter(
      (c) =>
        c &&
        typeof c === 'object' &&
        typeof c.id === 'string' &&
        !c.id.startsWith('seed-') &&
        c.authorName !== 'Carlos Henrique V.' &&
        c.authorName !== 'Dr. Roberto Silveira'
    );
    return genuineComments;
  } catch {
    return [];
  }
}

async function setStorageComments(animalId: string, comments: AnimalComment[]): Promise<void> {
  const key = `nelorehub_comments_v1_${animalId}`;
  const serialized = JSON.stringify(comments);
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, serialized);
      }
      return;
    }
    await SecureStore.setItemAsync(key, serialized);
  } catch {
    // Silently handle quota errors
  }
}

export function AnimalCommentsSection({
  animalId,
  animalName,
  accentColor = '#D4BA80',
  cardBorder = '#293F58',
}: AnimalCommentsSectionProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<AnimalComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Inicializa nome do autor a partir da sessão ativa (se houver)
  useEffect(() => {
    if (user?.name && user.name.trim().length > 0) {
      setAuthorName(user.name.trim());
    } else if (user?.email) {
      const prefix = user.email.split('@')[0];
      setAuthorName(prefix.charAt(0).toUpperCase() + prefix.slice(1));
    }
  }, [user]);

  // Carrega apenas comentários reais do storage e expurga seeds anteriores
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const stored = await getStorageComments(animalId);
      if (!isMounted) return;
      setComments(stored);
      // Mantém o storage sincronizado somente com comentários reais
      await setStorageComments(animalId, stored);
    })();
    return () => {
      isMounted = false;
    };
  }, [animalId]);

  // Envio de novo comentário real pelo usuário
  const handleSubmit = useCallback(async () => {
    const trimmedText = newComment.trim();
    if (!trimmedText) return;

    setIsSubmitting(true);
    const resolvedAuthor = authorName.trim() || 'Usuário NeloreHub';
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const formattedTime = `Hoje às ${hours}:${minutes}`;

    const newEntry: AnimalComment = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      authorName: resolvedAuthor,
      authorRole: 'Usuário NeloreHub',
      avatarColor: '#293F58',
      text: trimmedText,
      createdAt: formattedTime,
      likes: 0,
      hasLiked: false,
    };

    const updated = [newEntry, ...comments];
    setComments(updated);
    setNewComment('');
    setIsSubmitting(false);
    setFeedbackMsg('Comentário publicado com sucesso!');
    await setStorageComments(animalId, updated);

    setTimeout(() => {
      setFeedbackMsg(null);
    }, 3500);
  }, [newComment, authorName, comments, animalId]);

  // Curtir comentário
  const handleToggleLike = useCallback(
    async (commentId: string) => {
      const updated = comments.map((c) => {
        if (c.id === commentId) {
          const nextHasLiked = !c.hasLiked;
          return {
            ...c,
            hasLiked: nextHasLiked,
            likes: nextHasLiked ? c.likes + 1 : Math.max(0, c.likes - 1),
          };
        }
        return c;
      });
      setComments(updated);
      await setStorageComments(animalId, updated);
    },
    [comments, animalId]
  );

  return (
    <Animated.View
      entering={FadeInDown.delay(350).duration(400)}
      style={[styles.container, { borderColor: cardBorder }]}
    >
      {/* Cabeçalho da Seção */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.badgeRow}>
            <Ionicons name="chatbubbles" size={13} color={accentColor} style={{ marginRight: 5 }} />
            <Text style={[styles.badgeText, { color: accentColor }]}>COMUNIDADE & ZOOTECNIA</Text>
          </View>
          <Text style={styles.sectionTitle}>Comentários sobre o Exemplar</Text>
        </View>

        <View style={styles.countTag}>
          <Text style={[styles.countTagText, { color: accentColor }]}>
            {comments.length === 0
              ? 'Nenhum comentário'
              : comments.length === 1
              ? '1 comentário'
              : `${comments.length} comentários`}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionSubtitle}>
        Deixe sua avaliação técnica, observações de pista, carcaça ou acasalamentos recomendados para este animal.
      </Text>

      {/* Formulário para Adicionar Comentário */}
      <View style={styles.formContainer}>
        {/* Campo de Nome do Autor */}
        <View style={styles.authorRow}>
          <Ionicons name="person-circle-outline" size={18} color={accentColor} style={{ marginRight: 6 }} />
          <TextInput
            style={styles.authorInput}
            placeholder="Seu nome ou criatório (ex: Fazenda Esperança)"
            placeholderTextColor="#64748B"
            value={authorName}
            onChangeText={setAuthorName}
            maxLength={60}
          />
        </View>

        {/* Campo de Texto do Comentário */}
        <TextInput
          style={styles.commentInput}
          placeholder="Escreva sua análise técnica ou observação sobre este exemplar..."
          placeholderTextColor="#64748B"
          value={newComment}
          onChangeText={setNewComment}
          multiline
          numberOfLines={3}
          maxLength={600}
        />

        {/* Barra de Ações do Formulário */}
        <View style={styles.formFooterRow}>
          <Text style={styles.charCount}>{newComment.length}/600</Text>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSubmit}
            disabled={isSubmitting || newComment.trim().length === 0}
            style={[
              styles.submitBtn,
              { backgroundColor: accentColor },
              newComment.trim().length === 0 && styles.submitBtnDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#1D2E42" />
            ) : (
              <>
                <Text style={styles.submitBtnText}>Publicar Comentário</Text>
                <Ionicons name="send" size={13} color="#1D2E42" style={{ marginLeft: 6 }} />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Mensagem de Feedback */}
        {Boolean(feedbackMsg) && (
          <Animated.View entering={FadeInUp.duration(200)} style={styles.feedbackBanner}>
            <Ionicons name="checkmark-circle" size={14} color="#10B981" style={{ marginRight: 6 }} />
            <Text style={styles.feedbackText}>{feedbackMsg}</Text>
          </Animated.View>
        )}
      </View>

      {/* Lista de Comentários Reais */}
      <View style={styles.commentsList}>
        {comments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="chatbubbles-outline" size={24} color={accentColor} />
            </View>
            <Text style={styles.emptyTitle}>Nenhum comentário publicado ainda</Text>
            <Text style={styles.emptyText}>
              Seja o primeiro usuário a avaliar e registrar observações técnicas sobre este exemplar!
            </Text>
          </View>
        ) : (
          comments.map((item) => {
            const initials = item.authorName
              .split(' ')
              .map((w) => w[0])
              .filter(Boolean)
              .slice(0, 2)
              .join('')
              .toUpperCase();

            return (
              <View key={item.id} style={styles.commentCard}>
                {/* Cabeçalho do Comentário */}
                <View style={styles.commentCardHeader}>
                  <View style={[styles.avatarWrap, { backgroundColor: item.avatarColor || '#293F58' }]}>
                    <Text style={[styles.avatarText, { color: accentColor }]}>{initials || 'NH'}</Text>
                  </View>

                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.authorText}>{item.authorName}</Text>
                    <Text style={styles.commentMeta}>
                      {item.authorRole || 'Usuário NeloreHub'} • {item.createdAt}
                    </Text>
                  </View>

                  {/* Botão de Curtida */}
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleToggleLike(item.id)}
                    style={[
                      styles.likeBtn,
                      item.hasLiked && styles.likeBtnActive,
                    ]}
                  >
                    <Ionicons
                      name={item.hasLiked ? 'thumbs-up' : 'thumbs-up-outline'}
                      size={13}
                      color={item.hasLiked ? accentColor : '#94A3B8'}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.likeCountText, item.hasLiked && { color: accentColor }]}>
                      {item.likes}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Corpo do Comentário */}
                <Text style={styles.commentBody}>{item.text}</Text>
              </View>
            );
          })
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1D2E42',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  headerLeft: {
    flex: 1,
    paddingRight: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  countTag: {
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
  },
  countTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 18,
    marginBottom: 16,
  },
  formContainer: {
    backgroundColor: '#1D2E42',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
    marginBottom: 16,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1D2E42',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#293F58',
  },
  authorInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    padding: 0,
  },
  commentInput: {
    backgroundColor: '#1D2E42',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    minHeight: 70,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#293F58',
  },
  formFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  charCount: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    color: '#1D2E42',
    fontSize: 12,
    fontWeight: '800',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  feedbackText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
  },
  commentsList: {
    gap: 10,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    backgroundColor: '#1D2E42',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#293F58',
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 290,
  },
  commentCard: {
    backgroundColor: '#1D2E42',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#293F58',
  },
  commentCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
  },
  avatarText: {
    fontSize: 11,
    fontWeight: '800',
  },
  authorText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  commentMeta: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  likeBtnActive: {
    borderColor: 'rgba(212, 186, 128, 0.4)',
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
  },
  likeCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  commentBody: {
    fontSize: 12,
    lineHeight: 18,
    color: '#E2E8F0',
  },
});
