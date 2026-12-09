import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { requestFeedbackInbox, type FounderReport } from '@/services/founderFeedback';

const statuses = {
  PENDING: { label: 'Pendente', color: '#E9C977' },
  IN_REVIEW: { label: 'Em análise', color: '#9AC7F3' },
  RESOLVED: { label: 'Resolvido', color: '#87D7B3' },
  DECLINED: { label: 'Sem previsão', color: '#C1CBD7' },
};
const category = { BUG: 'Bug', SUGGESTION: 'Sugestão', FEEDBACK: 'Feedback' };
const date = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

function Status({ report }: { report: FounderReport }) {
  const status = statuses[report.status] ?? statuses.PENDING;
  return <Text style={[styles.status, { color: status.color }]}>{status.label}</Text>;
}

export function FounderFeedbackInbox({ token, initialReportId, onRead }: {
  token: string;
  initialReportId: string | null;
  onRead: () => void;
}) {
  const [reportId, setReportId] = useState(initialReportId);
  const [report, setReport] = useState<FounderReport | null>(null);
  const [reports, setReports] = useState<FounderReport[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setLoading(true);
    setFailed(false);
    async function load() {
      try {
        if (!reportId) {
          const page = await requestFeedbackInbox<{ reports: FounderReport[]; nextOffset: number | null }>(token, `?offset=${offset}`, options);
          if (controller.signal.aborted) return;
          setReports(current => offset === 0
            ? page.reports
            : [...current, ...page.reports.filter(item => !current.some(previous => previous.id === item.id))]);
          setNextOffset(page.nextOffset);
          return;
        }
        const data = await requestFeedbackInbox<{ report: FounderReport }>(token, `?id=${encodeURIComponent(reportId)}`, options);
        if (!controller.signal.aborted) setReport(data.report);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [token, reportId, offset, retry]);

  const responseVersion = report?.responseVersion;
  const responseUnread = Boolean(report?.responsePublishedAt && !report.responseReadAt);
  useEffect(() => {
    if (!reportId || report?.id !== reportId || !responseVersion || !responseUnread || failed || loading) return;
    const controller = new AbortController();
    void requestFeedbackInbox(token, '', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({ id: reportId, version: responseVersion }),
    }).then(() => {
      if (!controller.signal.aborted) onRead();
    }).catch(() => {
      // Keep the notification until the server acknowledges reading.
    });
    return () => controller.abort();
  }, [token, reportId, report?.id, responseVersion, responseUnread, failed, loading, onRead]);

  function goBack() {
    setReport(null);
    setOffset(0);
    setReportId(null);
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {reportId && (
        <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}>
          <Ionicons name="arrow-back" color="#D4BA80" size={18} />
          <Text style={styles.link}>Todos os meus relatos</Text>
        </Pressable>
      )}
      {failed && (
        <View style={styles.empty}>
          <Text accessibilityRole="alert" style={styles.muted}>Não foi possível carregar o relato.</Text>
          <Pressable accessibilityRole="button" onPress={() => setRetry(current => current + 1)} style={styles.back}>
            <Text style={styles.link}>Tentar novamente</Text>
          </Pressable>
        </View>
      )}
      {!failed && reportId && report?.id === reportId && (
        <View style={styles.detail}>
          <Text style={styles.muted}>{category[report.type]} · {date.format(new Date(report.createdAt))}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{report.title}</Text>
          <Status report={report} />
          <View style={styles.response}>
            <View style={styles.responseHeader}>
              <Ionicons name="chatbubble-ellipses-outline" color="#D4BA80" size={18} />
              <Text style={styles.responseTitle}>Resposta da equipe</Text>
            </View>
            <Text selectable style={styles.body}>{report.responseText || 'A equipe ainda está analisando o seu relato.'}</Text>
            {report.responsePublishedAt && <Text style={styles.muted}>{date.format(new Date(report.responsePublishedAt))}</Text>}
          </View>
          <Text style={styles.responseTitle}>Seu relato</Text>
          <Text selectable style={styles.body}>{report.description}</Text>
        </View>
      )}
      {!reportId && reports.map(item => {
        const unread = Boolean(item.responsePublishedAt && !item.responseReadAt);
        return (
          <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title}, ${unread ? 'nova resposta' : statuses[item.status]?.label || 'Pendente'}`}
            onPress={() => setReportId(item.id)} style={[styles.item, unread && styles.unreadItem]}>
            <View style={styles.itemLine}>
              <Text style={styles.muted}>{category[item.type]} · {date.format(new Date(item.createdAt))}</Text>
              <Status report={item} />
            </View>
            <View style={styles.itemLine}>
              <Text style={styles.itemTitle}>{item.title}</Text>
              <Ionicons name="chevron-forward" size={17} color="#D4BA80" />
            </View>
            {unread && <Text style={styles.link}>Nova resposta</Text>}
          </Pressable>
        );
      })}
      {!reportId && !loading && !failed && reports.length === 0 && (
        <View style={styles.empty}>
          <Ionicons name="file-tray-outline" color="#D4BA80" size={26} />
          <Text style={styles.itemTitle}>Você ainda não enviou relatos</Text>
          <Text style={styles.muted}>Os retornos da equipe aparecem aqui depois que você enviar um relato.</Text>
        </View>
      )}
      {!reportId && nextOffset !== null && !loading && !failed && (
        <Pressable accessibilityRole="button" onPress={() => setOffset(nextOffset)} style={styles.back}>
          <Text style={styles.link}>Ver mais relatos</Text>
        </Pressable>
      )}
      {loading && <ActivityIndicator accessibilityLabel="Carregando relatos" color="#D4BA80" style={styles.loading} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 10, paddingBottom: 8 },
  item: { gap: 6, padding: 14, borderWidth: 1, borderColor: '#415770', borderRadius: 13, backgroundColor: '#24384D' },
  unreadItem: { borderColor: '#B8A06A' },
  itemLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  itemTitle: { flexShrink: 1, color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  status: { fontSize: 12, fontWeight: '700' },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: { color: '#D4BA80', fontWeight: '700', fontSize: 13 },
  detail: { gap: 12, paddingBottom: 10 },
  heading: { color: '#FFFFFF', fontWeight: '800', fontSize: 20 },
  muted: { color: '#B7C7D9', fontSize: 12, lineHeight: 18 },
  body: { color: '#F1F5F9', fontSize: 15, lineHeight: 22 },
  response: { gap: 9, padding: 15, borderWidth: 1, borderColor: '#9C8456', borderRadius: 14, backgroundColor: '#273C52' },
  responseHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  responseTitle: { color: '#E2C98D', fontWeight: '700', fontSize: 14 },
  empty: { gap: 8, paddingHorizontal: 6, paddingVertical: 20 },
  loading: { padding: 16 },
});
