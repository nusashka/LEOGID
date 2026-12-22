import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '@/api/apiClient';
import { fetchQuizzes } from '@/api/quiz';
import { fetchMe } from '@/api/user';
import { getUploadUrl } from '@/api/media';
import { Text } from '@/components/Themed';
import { VisitAction, visitColors as color } from '@/components/VisitControls';
import { useZooSelection } from '@/context/ZooSelectionContext';
import type { Animal } from '@/types/animal';

type Question = { id: number; animal_id: number; animal_name: string; text: string; answers: string[] };
type Feedback = { is_correct: boolean; correct_answers: string[]; explanation: string | null };
type Mark = { question: Question; feedback: Feedback };
type Entry = { animal: Animal; count: number };

export default function PersonalQuiz() {
  const { selectedZoo } = useZooSelection();
  return <PersonalQuizForZoo key={selectedZoo?.id ?? 'none'} zooId={selectedZoo?.id} zooName={selectedZoo?.name} />;
}

function PersonalQuizForZoo({ zooId, zooName }: { zooId?: number; zooName?: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [length, setLength] = useState<5 | 10>(5);
  const [round, setRound] = useState<Question[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [review, setReview] = useState(false);
  const [loading, setLoading] = useState(Boolean(zooId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const pending = useRef(false);
  const question = round[marks.length];
  const questionAnimal = entries.find(entry => entry.animal.id === question?.animal_id)?.animal;
  const questionImage = getUploadUrl(questionAnimal?.icon_filepath, 'animal_icons');
  const finished = round.length > 0 && !question;
  const mistakes = finished ? marks.filter(mark => !mark.feedback.is_correct) : [];
  const count = entries.filter(entry => selected.includes(entry.animal.id))
    .reduce((sum, entry) => sum + entry.count, 0);
  const canStart = Boolean(zooId) && count >= length && selected.length <= length;

  useEffect(() => {
    if (!zooId) return;
    let active = true;
    setLoading(true);
    setError('');
    void (async () => {
      try {
        const user = await fetchMe();
        const animals = await apiRequest<Animal[]>(`/animals/?zoo_id=${zooId}`);
        const quizzes = await fetchQuizzes();
        const eligible = quizzes.filter(q => q.is_active && q.age_category_id === user.age_category_id);
        const counts = new Map(eligible.map(q => [q.animal_id, q.total_questions ?? 0]));
        if (active) setEntries(animals.flatMap(animal => {
          const count = counts.get(animal.id) ?? 0;
          return count > 0 ? [{ animal, count }] : [];
        }));
      } catch {
        if (active) setError('Не удалось загрузить вопросы');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [zooId, reload]);

  function reset(next: Question[], retry = false) {
    setRound(next);
    setMarks([]);
    setFeedback(null);
    setPicked([]);
    setReview(retry);
    setError('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function run<T>(operation: () => Promise<T>, apply: (result: T) => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      apply(await operation());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось выполнить действие');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: review ? 'Разбор ошибок' : 'Моя викторина' }} />
      {finished ? (
        <>
          <View style={styles.summary}>
            <Text style={styles.score}>{marks.length - mistakes.length} из {marks.length}</Text>
            <Text style={styles.secondary}>Верных ответов</Text>
          </View>
          <Text style={styles.heading}>По животным</Text>
          {Array.from(new Map(round.map(q => [q.animal_id, q.animal_name]))).map(([id, name]) => {
            const group = marks.filter(mark => mark.question.animal_id === id);
            return <View style={styles.result} key={id}><Text style={styles.label}>{name}</Text>
              <Text style={styles.secondary}>{group.filter(mark => mark.feedback.is_correct).length} из {group.length}</Text>
            </View>;
          })}
          {mistakes.length > 0 && <VisitAction icon="refresh-outline" title={`Повторить ошибки (${mistakes.length})`}
            onPress={() => reset(mistakes.map(mark => mark.question), true)} />}
          <VisitAction secondary={mistakes.length > 0} title="Составить заново" onPress={() => reset([])} />
        </>
      ) : question ? (
        <>
          {questionImage && <Image
            source={{ uri: questionImage }}
            style={styles.questionPhoto}
            accessibilityLabel={questionAnimal?.name}
          />}
          <Text style={styles.secondary}>{question.animal_name} · {marks.length + 1} из {round.length}</Text>
          <View style={styles.progress}>{round.map((q, index) => <View key={q.id}
            style={[styles.segment, index <= marks.length && styles.active]} />)}</View>
          <Text style={styles.heading}>{question.text}</Text>
          {question.answers.map(answer => {
            const checked = picked.includes(answer);
            const correct = feedback?.correct_answers.includes(answer);
            return <Pressable key={answer} accessibilityRole="checkbox" accessibilityLabel={answer} accessibilityState={{ checked, disabled: !!feedback || busy }}
              disabled={!!feedback || busy}
              onPress={() => setPicked(current => checked ? current.filter(value => value !== answer) : [...current, answer])}
              style={[styles.option, (checked || correct) && styles.selected, feedback && checked && !correct && styles.incorrect]}>
              <Ionicons name={feedback && checked && !correct ? 'close-circle' : correct || checked ? 'checkmark-circle' : 'ellipse-outline'}
                size={22} color={feedback && checked && !correct ? '#A03126' : color.green} />
              <Text style={styles.label}>{answer}</Text>
            </Pressable>;
          })}
          {feedback ? (
            <>
              <Text style={styles.secondary}>{feedback.explanation || (feedback.is_correct ? 'Верно!' : 'Правильные варианты выделены')}</Text>
              <VisitAction title={marks.length + 1 === round.length ? 'Посмотреть итоги' : 'Дальше'} onPress={() => {
                setMarks(current => [...current, { question, feedback }]);
                setPicked([]);
                setFeedback(null);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }} />
            </>
          ) : <VisitAction title={busy ? 'Проверяем…' : 'Проверить ответ'} disabled={!picked.length || busy}
            onPress={() => void run(
              () => apiRequest<Feedback>('/quiz/personal/answer', {
                method: 'POST', body: JSON.stringify({ zoo_id: zooId, question_id: question.id, answers: picked }),
              }), setFeedback
            )} />}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        </>
      ) : (
        <>
          <Text style={styles.heading}>О ком будут вопросы?</Text>
          {zooName && <Text style={styles.secondary}>{zooName}</Text>}
          {loading ? <ActivityIndicator color={color.green} /> : !zooId ? (
            <Text style={styles.secondary}>Сначала выберите зоопарк</Text>
          ) : entries.length ? (
            <>
              <View style={styles.grid}>
                {entries.map(({ animal }) => {
                  const checked = selected.includes(animal.id);
                  const image = getUploadUrl(animal.icon_filepath, 'animal_icons');
                  return <Pressable key={animal.id} accessibilityRole="checkbox" accessibilityLabel={animal.name} accessibilityState={{ checked }}
                    onPress={() => {
                      setError('');
                      setSelected(current => checked ? current.filter(id => id !== animal.id) : [...current, animal.id]);
                    }}
                    style={[styles.tile, checked && styles.selected]}>
                    {image ? <Image source={{ uri: image }} style={styles.photo} />
                      : <View style={[styles.photo, styles.placeholder]}><Ionicons name="paw-outline" size={31} color={color.green} /></View>}
                    <View style={styles.tileLabel}><Text style={styles.label}>{animal.name}</Text>
                      <Ionicons name={checked ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={color.green} />
                    </View>
                  </Pressable>;
                })}
              </View>
              <Text style={styles.label}>Длина викторины</Text>
              <View style={styles.result}>{([5, 10] as const).map(value => (
                <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: value === length }}
                  style={[styles.length, value === length && styles.selected]} onPress={() => { setLength(value); setError(''); }}>
                  <Text style={styles.label}>{value} вопросов</Text>
                </Pressable>
              ))}</View>
              <Text style={styles.secondary}>{selected.length > length ? 'Выбрано больше животных, чем вопросов' : `Доступно вопросов: ${count}`}</Text>
              <VisitAction title={busy ? 'Составляем…' : 'Начать викторину'} disabled={!canStart || busy}
                onPress={() => void run(() => apiRequest<Question[]>('/quiz/personal', {
                  method: 'POST', body: JSON.stringify({ zoo_id: zooId, animal_ids: selected, length }),
                }), reset)} />
            </>
          ) : !error && <Text style={styles.secondary}>В этом зоопарке пока нет вопросов для вашего возраста</Text>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!error && !entries.length && <VisitAction secondary title="Повторить загрузку" onPress={() => setReload(value => value + 1)} />}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  content: { alignSelf: 'center', width: '100%', maxWidth: 620, padding: 20, paddingBottom: 104, gap: 14 },
  heading: { color: color.ink, fontFamily: 'SNPro-Bold', fontSize: 27 },
  secondary: { fontSize: 16, color: color.muted },
  label: { fontSize: 16, fontFamily: 'SNPro-SemiBold', color: color.ink, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: '47%', flexGrow: 1, maxWidth: '49%', borderRadius: 16, borderWidth: 1, borderColor: color.border, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 1.45 },
  questionPhoto: { width: '100%', aspectRatio: 1.6, borderRadius: 16, backgroundColor: color.mint },
  placeholder: { backgroundColor: color.mint, justifyContent: 'center', alignItems: 'center' },
  tileLabel: { padding: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  result: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  length: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: color.border },
  selected: { backgroundColor: color.mint, borderColor: color.green },
  progress: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, backgroundColor: color.border, borderRadius: 3 },
  active: { backgroundColor: color.green },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: color.border },
  incorrect: { borderColor: '#BD5140', backgroundColor: '#FFF0EA' },
  summary: { backgroundColor: color.mint, borderRadius: 18, padding: 24, gap: 4, alignItems: 'center' },
  score: { fontFamily: 'SNPro-Bold', fontSize: 42, color: color.green },
  error: { color: '#A03126', fontSize: 15 },
});
