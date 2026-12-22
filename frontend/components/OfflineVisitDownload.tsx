import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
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
            : 'Нет связи с сервером. Попробуйте ещё раз.');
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
          <Text style={styles.title} accessibilityRole="header">Офлайн-пакет</Text>
          <Text style={styles.meta}>{saved && matchesPlan
            ? `Скачано: ${saved.stops.length} из ${stops.length} · ${formatVisitSize(saved.bytes)}`
            : saved ? 'Сохранён предыдущий план' : `Остановок в плане: ${stops.length}`}</Text>
        </View>
      </View>
      {saved && <VisitAction title="Открыть офлайн-прогулку" icon="arrow-forward-outline"
        onPress={() => router.push({ pathname: '/offline-walks', params: { zoo: zooId.toString() } })} />}
      {!!error && <Text style={styles.error} accessibilityRole="alert">
        {error}{saved ? ' Скачанный пакет сохранён.' : ''}
      </Text>}
      {busy ? (
        <View style={styles.status}>
          <View style={styles.header} accessibilityLiveRegion="polite">
            <ActivityIndicator color={color.green} />
            <Text style={styles.meta}>{busy === 'prepare' ? 'Проверяем материалы'
              : progress.total > 0 ? `Сохранено файлов: ${progress.done} из ${progress.total}` : 'Сохраняем пакет'}</Text>
          </View>
          <VisitAction title="Отменить" secondary onPress={() => pending.current?.abort()} />
        </View>
      ) : manifest ? (
        <>
          <View style={styles.details}>
            <Text style={styles.meta}>Описания: {includedText} из {manifest.stops.length} · Аудио: {includedAudio} из {manifest.stops.length}</Text>
            <Text style={styles.size}>{formatVisitSize(manifest.media_bytes)} медиа</Text>
          </View>
          <VisitAction title={saved ? 'Скачать обновление' : 'Скачать для офлайн'} icon="download-outline"
            onPress={() => void run('save')} />
        </>
      ) : (
        <VisitAction title={saved ? 'Проверить обновление' : 'Подготовить пакет'} icon="download-outline"
          secondary={!!saved} onPress={() => void run('prepare')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderWidth: 1, borderColor: color.border, borderRadius: 8, padding: 14, gap: 12, marginTop: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 40, height: 40, borderRadius: 8, backgroundColor: color.mint, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  title: { color: color.ink, fontFamily: 'SNPro-Bold', fontSize: 18 },
  meta: { color: color.muted, fontSize: 14, flexShrink: 1 },
  size: { color: color.ink, fontFamily: 'SNPro-SemiBold', fontSize: 14 },
  details: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  status: { gap: 12 },
  error: { color: '#A03126', fontSize: 14 },
});
