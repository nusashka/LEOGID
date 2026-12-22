import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import QRCode from 'qrcode-terminal/vendor/QRCode';
import { Text } from '@/components/Themed';
import { VisitAction, visitColors as color } from '@/components/VisitControls';
import { OfflineVisitDownload } from '@/components/OfflineVisitDownload';
import { getUploadUrl } from '@/api/media';
import type { Animal } from '@/types/animal';
import { getAnimalCode, getAnimalIdFromCode, planStops } from '@/utils/zooVisit';

type Props = { animals: Animal[]; onOpenAnimal: (animal: Animal) => void };
const TIMES = [20, 30, 45];
const STOP_LENGTHS = [5, 10, 15];

export function ZooVisit(props: Props & { zooId: string }) {
  return <VisitPanel key={props.zooId} zooId={Number(props.zooId)}
    animals={props.animals} onOpenAnimal={props.onOpenAnimal} />;
}

function VisitPanel({ animals, onOpenAnimal, zooId }: Props & { zooId: number }) {
  const [mode, setMode] = useState<'plan' | 'code' | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [visited, setVisited] = useState<number[]>([]);
  const [limit, setLimit] = useState(30);
  const [perStop, setPerStop] = useState(10);
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);
  const [labelId, setLabelId] = useState<number | null>(null);
  const byId = new Map(animals.map(animal => [animal.id, animal]));
  const availableIds = selected.filter(id => byId.has(id));
  const stops = planStops(availableIds, limit, perStop);
  const activeLabel = animals.find(animal => animal.id === labelId);
  const completed = stops.filter(id => visited.includes(id)).length;

  function toggleId(ids: number[], id: number) {
    return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id];
  }

  function openCode() {
    const id = getAnimalIdFromCode(code);
    const animal = id === undefined ? undefined : byId.get(id);
    if (animal) {
      setError(false);
      onOpenAnimal(animal);
    } else {
      setError(true);
    }
  }

  return (
    <View style={styles.section}>
      <View style={styles.switches}>
        <View style={styles.switch}><VisitAction title="План прогулки" icon="footsteps-outline" secondary={mode !== 'plan'}
          onPress={() => setMode(mode === 'plan' ? null : 'plan')} /></View>
        <View style={styles.switch}><VisitAction title="Код вольера" icon="qr-code-outline" secondary={mode !== 'code'}
          onPress={() => setMode(mode === 'code' ? null : 'code')} /></View>
      </View>
      {mode === 'plan' && (
        <View style={styles.group}>
          <TimeOptions label="Время прогулки" options={TIMES} value={limit} onChange={setLimit} />
          <TimeOptions label="На остановку и переход" options={STOP_LENGTHS} value={perStop} onChange={setPerStop} />
          <Text style={styles.heading}>Выберите животных по порядку</Text>
          {animals.map(animal => (
            <AnimalRow key={animal.id} animal={animal} selected={selected.includes(animal.id)}
              onPress={() => setSelected(ids => toggleId(ids, animal.id))} />
          ))}
          {stops.length > 0 && (
            <>
              <View style={styles.summary}>
                <Text style={styles.heading}>Ваш план</Text>
                <Text style={styles.muted}>{stops.length * perStop} мин · посещено {completed} из {stops.length}</Text>
              </View>
              {stops.map((id, index) => (
                <AnimalRow key={id} animal={byId.get(id)!} selected={visited.includes(id)}
                  prefix={`${index + 1}. `} onPress={() => setVisited(ids => toggleId(ids, id))} />
              ))}
              {availableIds.length > stops.length && <Text style={styles.muted}>
                Не поместилось в план: {availableIds.length - stops.length}. Можно увеличить время прогулки.
              </Text>}
              <OfflineVisitDownload key={stops.join('-')} zooId={zooId} stops={stops} />
            </>
          )}
        </View>
      )}
      {mode === 'code' && (
        <View style={styles.group}>
          <Text style={styles.heading}>Открыть по коду</Text>
          <TextInput value={code} onChangeText={value => { setCode(value); setError(false); }}
            onSubmitEditing={openCode} autoCapitalize="characters" autoCorrect={false}
            accessibilityLabel="Код вольера" placeholder="LEOGID:123" placeholderTextColor={color.muted}
            maxLength={32} style={styles.input} />
          {error && <Text style={styles.error} accessibilityRole="alert">Код не найден в этом зоопарке. Проверьте ввод.</Text>}
          <VisitAction title="Открыть карточку" disabled={!code.trim()} onPress={openCode} />
          <Text style={styles.heading}>Метки животных</Text>
          {animals.map(animal => (
            <AnimalRow key={animal.id} animal={animal} selected={labelId === animal.id}
              onPress={() => setLabelId(current => current === animal.id ? null : animal.id)} />
          ))}
          {activeLabel && <EnclosureCode key={activeLabel.id} animal={activeLabel}
            onPress={() => onOpenAnimal(activeLabel)} />}
        </View>
      )}
    </View>
  );
}

function TimeOptions({ label, options, value, onChange }: {
  label: string; options: number[]; value: number; onChange: (value: number) => void;
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.switches}>{options.map(option => (
        <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: option === value }}
          onPress={() => onChange(option)} style={[styles.time, option === value && styles.selected]}>
          <Text style={styles.label}>{option} мин</Text>
        </Pressable>
      ))}</View>
    </View>
  );
}

function AnimalRow({ animal, selected, onPress, prefix = '' }: {
  animal: Animal; selected: boolean; onPress: () => void; prefix?: string;
}) {
  const url = getUploadUrl(animal.icon_filepath, 'animal_icons');
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={prefix + animal.name} accessibilityState={{ checked: selected }}
      onPress={onPress} style={[styles.row, selected && styles.selected]}>
      {url ? <Image style={styles.thumbnail} source={{ uri: url }} />
        : <Ionicons name="paw-outline" size={22} color={color.green} />}
      <Text style={styles.rowLabel}>{prefix}{animal.name}</Text>
      <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={color.green} />
    </Pressable>
  );
}

function EnclosureCode({ animal, onPress }: { animal: Animal; onPress: () => void }) {
  const value = getAnimalCode(animal.id);
  const { size, path } = useMemo(() => {
    const qr = new QRCode(-1, 0);
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let row = 0; row < count; row++) {
      for (let column = 0; column < count; column++) {
        if (qr.isDark(row, column)) path += `M${column + 4},${row + 4}h1v1h-1z`;
      }
    }
    return { size: count + 8, path };
  }, [value]);
  return (
    <View style={styles.code}>
      <Text style={styles.heading}>{animal.name}</Text>
      <Svg width={192} height={192} viewBox={`0 0 ${size} ${size}`} accessibilityLabel={`QR-код ${value}`}>
        <Path fill="#fff" d={`M0,0h${size}v${size}h-${size}z`} />
        <Path d={path} fill="#111" />
      </Svg>
      <Text selectable style={styles.label}>{value}</Text>
      <VisitAction title="Карточка животного" icon="arrow-forward-outline" secondary onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16, marginTop: 16, marginBottom: 8 },
  group: { gap: 10 },
  switches: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  switch: { flexBasis: 135, flexGrow: 1 },
  heading: { color: color.ink, fontSize: 20, fontFamily: 'SNPro-Bold' },
  label: { color: color.ink, fontSize: 15, fontFamily: 'SNPro-SemiBold' },
  muted: { color: color.muted, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: color.border },
  rowLabel: { color: color.ink, fontSize: 16, flex: 1 },
  thumbnail: { width: 36, height: 36, borderRadius: 8, backgroundColor: color.mint },
  time: { flexGrow: 1, minHeight: 44, padding: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: color.border },
  selected: { backgroundColor: color.mint, borderColor: color.green },
  summary: { backgroundColor: color.mint, padding: 14, gap: 4, borderRadius: 14 },
  input: { borderWidth: 1, borderColor: color.border, borderRadius: 12, minHeight: 48, paddingHorizontal: 12, fontSize: 16, fontFamily: 'SNPro-Regular', color: color.ink },
  error: { color: '#A03126' },
  code: { alignItems: 'center', gap: 10, paddingVertical: 16 },
});
