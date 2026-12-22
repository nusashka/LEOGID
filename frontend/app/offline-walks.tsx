import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/Themed';
import { VisitAction, visitColors as color } from '@/components/VisitControls';
import { getOfflineFile, offlineAppLaunch, releaseOfflineFile } from '@/utils/offlineFiles';
import { readVisits, removeVisit } from '@/utils/offlineVisit';
import { formatVisitSize, type SavedVisit } from '@/utils/offlineVisitTypes';

type Stop = SavedVisit['stops'][number];

export default function OfflineWalksScreen() {
  const router = useRouter();
  const { zoo } = useLocalSearchParams<{ zoo?: string }>();
  const [visits, setVisits] = useState<SavedVisit[]>();
  const [walk, setWalk] = useState<string>();
  const [stop, setStop] = useState<number>();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const selected = visits?.find(visit => visit.id === walk);
  const animal = selected?.stops.find(item => item.animalId === stop);
  const offline = offlineAppLaunch();
  const screenTitle = animal?.name ?? (selected ? 'Прогулка' : 'Офлайн-прогулки');

  useFocusEffect(useCallback(() => {
    let active = true;
    readVisits().then(items => {
      if (!active) return;
      setVisits(items);
      if (zoo) setWalk(items.find(item => item.zooId === Number(zoo))?.id);
    }).catch(() => {
      if (active) {
        setVisits([]);
        setError('Не удалось прочитать сохранённые прогулки.');
      }
    });
    return () => { active = false; };
  }, [zoo]));

  function goBack() {
    setError('');
    if (confirm) setConfirm(false);
    else if (animal) setStop(undefined);
    else if (selected) setWalk(undefined);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function deleteSelected() {
    if (!selected || deleting) return;
    setDeleting(true);
    setError('');
    try {
      await removeVisit(selected.id);
      setVisits(items => items?.filter(item => item.id !== selected.id));
      setWalk(undefined);
      setConfirm(false);
    } catch {
      setError('Не удалось удалить пакет. Попробуйте ещё раз.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.top}>
        {selected || !offline ? <Pressable onPress={goBack} style={styles.iconButton}
          accessibilityRole="button" accessibilityLabel="Назад" disabled={deleting}>
          <Ionicons name="chevron-back" size={23} color={color.ink} />
        </Pressable> : <View style={styles.iconButton} />}
        <Text style={styles.topTitle} accessibilityRole="header" numberOfLines={1}>{screenTitle}</Text>
        <View style={styles.iconButton} />
      </View>
      <ScrollView key={animal?.animalId ?? selected?.id ?? 'list'} contentContainerStyle={styles.body}>
        {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        {!visits ? <ActivityIndicator color={color.green} /> : animal && selected ? (
          <OfflineAnimal visit={selected} stop={animal} />
        ) : selected ? (
          <>
            <View style={styles.summary}>
              <Text style={styles.title} accessibilityRole="header">{selected.zooName}</Text>
              <View style={styles.status}>
                <Ionicons name="checkmark-circle" size={17} color={color.green} />
                <Text style={styles.muted}>Скачано · {formatVisitSize(selected.bytes)}</Text>
              </View>
            </View>
            {selected.stops.map((item, index) => (
              <OfflineStopRow key={item.animalId} id={selected.id} stop={item} index={index}
                onPress={() => setStop(item.animalId)} />
            ))}
            {confirm ? (
              <View style={styles.confirm}>
                <Text style={styles.rowTitle}>Удалить прогулку?</Text>
                <VisitAction title={deleting ? 'Удаляем…' : 'Удалить пакет'} disabled={deleting}
                  onPress={() => void deleteSelected()} />
                <VisitAction title="Отмена" secondary disabled={deleting} onPress={() => setConfirm(false)} />
              </View>
            ) : <Pressable onPress={() => setConfirm(true)} style={styles.remove} accessibilityRole="button">
              <Ionicons name="trash-outline" color={color.muted} size={19} />
              <Text style={styles.muted}>Удалить с устройства</Text>
            </Pressable>}
          </>
        ) : visits.length ? (
          <>
            {visits.map(visit => (
              <Pressable key={visit.id} accessibilityRole="button" accessibilityLabel={visit.zooName}
                onPress={() => { setWalk(visit.id); setConfirm(false); }} style={styles.row}>
                <View style={styles.thumbnail}><Ionicons name="map-outline" size={22} color={color.green} /></View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{visit.zooName}</Text>
                  <Text style={styles.muted}>{visit.stops.length} ост. · {formatVisitSize(visit.bytes)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={19} color={color.muted} />
              </Pressable>
            ))}
          </>
        ) : (
          <View style={styles.summary}>
            <View style={styles.heroIcon}><Ionicons name="cloud-download-outline" color={color.green} size={28} /></View>
            <Text style={styles.title}>Нет скачанных прогулок</Text>
            {!offline && <VisitAction title="К зоопаркам" onPress={() => router.replace('/zoos')} secondary />}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function useLocalAsset(visitId: string, name: string | null) {
  const [uri, setUri] = useState<string | null | undefined>(name ? undefined : null);
  useEffect(() => {
    if (!name) return;
    let active = true;
    let resolved: string | null = null;
    getOfflineFile(visitId, name).then(value => {
      if (active) { resolved = value; setUri(value); }
      else if (value) releaseOfflineFile(value);
    }).catch(() => { if (active) setUri(null); });
    return () => {
      active = false;
      if (resolved) releaseOfflineFile(resolved);
    };
  }, [visitId, name]);
  return uri;
}

function OfflineStopRow({ id, stop, index, onPress }: { id: string; stop: Stop; index: number; onPress: () => void }) {
  const image = useLocalAsset(id, stop.image);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={stop.name}
      accessibilityHint={stop.audio ? 'Есть аудио' : 'Без аудио'} onPress={onPress} style={styles.row}>
      {image ? <Image source={{ uri: image }} style={styles.thumbnail} /> : <View style={styles.thumbnail}>
        <Ionicons name="paw-outline" size={21} color={color.green} />
      </View>}
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{index + 1}. {stop.name}</Text>
      </View>
      {stop.audio && <Ionicons name="headset-outline" size={20} color={color.green} />}
      <Ionicons name="chevron-forward" size={19} color={color.muted} />
    </Pressable>
  );
}

function OfflineAnimal({ visit, stop }: { visit: SavedVisit; stop: Stop }) {
  const image = useLocalAsset(visit.id, stop.image);
  const audio = useLocalAsset(visit.id, stop.audio);
  return (
    <>
      {image && <Image source={{ uri: image }} style={styles.portrait} resizeMode="cover" />}
      <View style={styles.detail}>
        {audio ? <LocalPlayer uri={audio} /> : audio === undefined ? (
          <ActivityIndicator size="small" color={color.green} accessibilityLabel="Загрузка записи" />
        ) : <Text style={styles.muted}>{stop.audio ? 'Файл недоступен.' : 'Без аудио'}</Text>}
        <Text style={styles.copy} selectable>{stop.text || 'Нет описания.'}</Text>
      </View>
    </>
  );
}

function LocalPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri, contentType: 'progressive' });
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const change = player.addListener('playingChange', event => setPlaying(event.isPlaying));
    const status = player.addListener('statusChange', event => setError(event.status === 'error'));
    return () => { change.remove(); status.remove(); };
  }, [player]);
  return (
    <View>
      <VideoView style={styles.hiddenPlayer} player={player} nativeControls={false} />
      <VisitAction title={playing ? 'Пауза' : 'Слушать'} icon={playing ? 'pause' : 'play'} disabled={error} accent
        onPress={() => {
          try {
            if (player.playing) player.pause();
            else player.play();
          } catch { setError(true); }
        }} />
      {error && <Text style={styles.error} accessibilityRole="alert">Не удалось воспроизвести сохранённую запись.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  top: { minHeight: 52, borderBottomWidth: 1, borderBottomColor: color.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 },
  topTitle: { flex: 1, textAlign: 'center', fontFamily: 'SNPro-Bold', fontSize: 17, color: color.ink },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 8, width: '100%', maxWidth: 620, alignSelf: 'center' },
  summary: { gap: 4, paddingVertical: 8, marginBottom: 4 },
  detail: { gap: 14, paddingVertical: 8 },
  heroIcon: { marginBottom: 2 },
  title: { fontSize: 25, fontFamily: 'SNPro-Bold', color: color.ink },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muted: { color: color.muted, fontSize: 14 },
  row: { gap: 10, paddingVertical: 8, paddingHorizontal: 10, minHeight: 62,
    flexDirection: 'row', alignItems: 'center', backgroundColor: color.surface, borderRadius: 8 },
  rowText: { flex: 1, gap: 3 },
  rowTitle: { color: color.ink, fontFamily: 'SNPro-Bold', fontSize: 16 },
  thumbnail: { width: 44, height: 44, borderRadius: 6, backgroundColor: color.mint, alignItems: 'center', justifyContent: 'center' },
  portrait: { width: '100%', aspectRatio: 1.42, maxHeight: 300, borderRadius: 16, backgroundColor: color.mint },
  copy: { fontSize: 16, lineHeight: 24, color: color.ink },
  confirm: { borderWidth: 1, borderColor: color.border, borderRadius: 8, padding: 12, gap: 10 },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44 },
  error: { color: color.danger, fontSize: 14 },
  hiddenPlayer: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
