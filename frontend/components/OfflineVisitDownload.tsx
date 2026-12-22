import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { Text } from '@/components/Themed';
import { VisitAction, visitColors as color } from '@/components/VisitControls';
import { prepareVisit, readVisits, saveVisit } from '@/utils/offlineVisit';
import { formatVisitSize, type SavedVisit, type VisitManifest } from '@/utils/offlineVisitTypes';

export function OfflineVisitDownload({ zooId, stops }: { zooId: number; stops: number[] }) {
  const router = useRouter();
  const [saved, setSaved] = useState<SavedVisit>();
  const [manifest, setManifest] = useState<VisitManifest>();
  const [busy, setBusy] = useState<'prepare' | 'save'>();
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    readVisits().then(items => {
      if (active) setSaved(items.find(item => item.zooId === zooId));
    }).catch(() => undefined);
    return () => {
      active = false;
      pending.current?.abort();
      pending.current = null;
    };
  }, [zooId]);

  async function run(step: 'prepare' | 'save') {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    const current = () => pending.current === request;
    setBusy(step);
    setError('');
    try {
      if (step === 'prepare') {
        const next = await prepareVisit(zooId, stops, request.signal);
        if (current()) setManifest(next);
      } else if (manifest) {
        const next = await saveVisit(manifest, request.signal, (done, total) => {
          if (current()) setProgress({ done, total });
        });
        if (current()) {
          setSaved(next);
          setManifest(undefined);
        }
      }
    } catch (reason) {
      if (current()) {
        setError(request.signal.aborted
          ? 'Загрузка отменена.'
          : reason instanceof Error && !/fetch|network|abort/i.test(reason.message)
            ? reason.message
            : 'Не удалось скачать.');
        if (step === 'save') setManifest(undefined);
      }
    } finally {
      if (current()) {
        pending.current = null;
        setBusy(undefined);
      }
    }
  }

  const includedAudio = manifest?.stops.filter(stop => stop.audio).length ?? 0;
  const includedText = manifest?.stops.filter(stop => stop.text).length ?? 0;
  const matchesPlan = !!saved && saved.stops.length === stops.length &&
    stops.every((id, index) => saved.stops[index].animalId === id);

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.icon}><Ionicons name="cloud-download-outline" color={color.green} size={22} /></View>
        <View style={styles.info}>
          <Text style={styles.title} accessibilityRole="header">Прогулка офлайн</Text>
          {manifest ? (
            <Text style={styles.meta}>
              {formatVisitSize(manifest.media_bytes)} · {includedAudio > 0 ? `Аудио: ${includedAudio} из ${manifest.stops.length}` : 'Без аудио'}
              {includedText < manifest.stops.length ? ` · Тексты: ${includedText} из ${manifest.stops.length}` : ''}
            </Text>
          ) : saved && !error ? (
            <Text style={styles.meta}>{matchesPlan
              ? `Скачано · ${formatVisitSize(saved.bytes)}` : 'Скачан предыдущий план'}</Text>
          ) : null}
        </View>
        {saved && !busy && !manifest && <Pressable onPress={() => void run('prepare')}
          accessibilityRole="button" accessibilityLabel="Проверить обновление"
          style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}>
          <Ionicons name="refresh-outline" size={22} color={color.green} />
        </Pressable>}
      </View>
      {!!error && <Text style={styles.error} accessibilityRole="alert">{error}
        {saved ? ' Старый пакет сохранён.' : ''}</Text>}
      {busy ? (
        <View style={styles.header}>
          <Text style={[styles.info, styles.meta]} accessibilityLiveRegion="polite">{busy === 'prepare' ? 'Проверяем…'
            : progress.total > 0 ? `Загрузка: ${progress.done} из ${progress.total}` : 'Загружаем…'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Отменить загрузку"
            style={styles.refresh} onPress={() => pending.current?.abort()}>
            <Ionicons name="close" size={21} color={color.ink} />
          </Pressable>
        </View>
      ) : manifest ? (
        <View style={styles.header}>
          <View style={styles.info}><VisitAction title={saved ? 'Обновить пакет' : 'Скачать'} icon="download-outline"
            accent onPress={() => void run('save')} /></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Закрыть сведения о пакете"
            style={styles.refresh} onPress={() => setManifest(undefined)}>
            <Ionicons name="close" size={21} color={color.ink} />
          </Pressable>
        </View>
      ) : saved ? (
        <VisitAction title="Открыть прогулку" icon="arrow-forward-outline" accent
          onPress={() => router.push({ pathname: '/offline-walks', params: { zoo: zooId.toString() } })} />
      ) : (
        <VisitAction title="Скачать офлайн" icon="download-outline" accent onPress={() => void run('prepare')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border, paddingTop: 12, gap: 10, marginTop: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.mint, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  title: { color: color.ink, fontFamily: 'SNPro-Bold', fontSize: 18 },
  meta: { color: color.muted, fontSize: 14, flexShrink: 1 },
  refresh: { width: 44, height: 44, borderRadius: 22, backgroundColor: color.surface,
    alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: .7 },
  error: { color: color.danger, fontSize: 14 },
});
