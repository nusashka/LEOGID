import { Ionicons } from '@expo/vector-icons';
import { useEffect, useId, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { apiRequest } from '@/api/apiClient';
import { Text } from '@/components/Themed';
import { VisitAction, visitColors as color } from '@/components/VisitControls';

type Suggestion = { id: string; question: string };
type Suggestions = { status: 'ready' | 'insufficient_material' | 'age_required'; suggestions: Suggestion[] };
type GuideQuestion = { topic_id: string } | { question: string };
type GuideAnswer = {
  status: 'answered';
  mode: 'extractive' | 'model_ranked';
  answer: string;
  source: { kind: 'description' | 'characteristic'; id: number; title: string; excerpt: string; unit: string | null };
  model_unavailable: boolean;
};
type Answer = GuideAnswer | { status: 'insufficient_material' | 'age_required' };
type Loading = { status: 'loading' };
type Unavailable = { status: 'unavailable' };
type Result = Answer | Loading | { status: 'unavailable'; retry: GuideQuestion } | null;

const MAX_QUESTION_LENGTH = 240;
const AGE_REQUIRED = 'Выберите возрастную категорию в профиле.';
const NO_ANSWER = 'Не нашли подтверждённый ответ в материалах.';
const UNAVAILABLE = 'Гид временно недоступен.';

function requestGuide<T>(endpoint: string, question?: GuideQuestion): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Guide request timed out')), 10_000);
  });
  const request = apiRequest<T>(endpoint, question ? { method: 'POST', body: JSON.stringify(question) } : undefined);
  return Promise.race([request, deadline]).finally(() => clearTimeout(timer));
}

function AnswerQuote({ result }: { result: GuideAnswer }) {
  const { source } = result;
  const sourceKind = source.kind === 'description' ? 'Описание' : 'Характеристика';
  const sourceTitle = [sourceKind, source.title].filter(Boolean).join(' · ');
  const mode = result.mode === 'model_ranked'
    ? 'Цитата подобрана с ИИ'
    : result.model_unavailable
      ? 'Модель недоступна · показана цитата без ИИ'
      : 'Поиск по материалам · без ИИ';

  return (
    <View style={styles.answer}>
      <Text style={styles.label} accessibilityRole="header">Ответ из материалов</Text>
      <Text style={styles.quote} selectable>{source.excerpt}</Text>
      <Text style={styles.muted}>Источник: {sourceTitle}{source.unit ? ` (${source.unit})` : ''}</Text>
      <Text style={styles.muted}>{mode}</Text>
    </View>
  );
}

function GuidePanel({ animalId }: { animalId: number }) {
  const endpoint = `/guide/animals/${animalId}`;
  const [attempt, setAttempt] = useState(0);
  const [suggestions, setSuggestions] = useState<Suggestions | Loading | Unavailable>({ status: 'loading' });
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState<Result>(null);
  const pending = useRef<GuideQuestion | null>(null);

  useEffect(() => {
    let active = true;
    requestGuide<Suggestions>(`${endpoint}/suggestions`).then(
      (data) => { if (active) setSuggestions(data); },
      () => { if (active) setSuggestions({ status: 'unavailable' }); }
    );
    return () => { active = false; };
  }, [attempt, endpoint]);

  useEffect(() => () => { pending.current = null; }, []);

  async function ask(question: GuideQuestion) {
    if (pending.current) return;
    pending.current = question;
    setResult({ status: 'loading' });
    Keyboard.dismiss();
    try {
      const answer = await requestGuide<Answer>(`${endpoint}/ask`, question);
      if (pending.current !== question) return;
      if (answer.status === 'answered' && 'question' in question) setDraft('');
      setResult(answer);
    } catch {
      if (pending.current === question) setResult({ status: 'unavailable', retry: question });
    } finally {
      if (pending.current === question) pending.current = null;
    }
  }

  const asking = result?.status === 'loading';
  const draftQuestion = draft.trim();
  const canSubmit = !asking && draftQuestion.length >= 2;
  const submit = () => { if (canSubmit) void ask({ question: draftQuestion }); };
  const notice = result?.status === 'loading' ? 'Ищем в материалах…'
    : result?.status === 'insufficient_material' ? NO_ANSWER
    : result?.status === 'age_required' ? AGE_REQUIRED
    : result?.status === 'unavailable' ? UNAVAILABLE
    : null;
  const panelNotice = suggestions.status === 'loading' ? 'Загружаем вопросы…'
    : suggestions.status === 'age_required' ? AGE_REQUIRED
    : suggestions.status === 'insufficient_material' ? 'Для этого животного пока нет материалов для вашей возрастной категории.'
    : suggestions.status === 'unavailable' ? UNAVAILABLE
    : null;

  useEffect(() => {
    if (Platform.OS === 'ios') {
      const message = result?.status === 'answered' ? 'Ответ найден в материалах.' : notice ?? panelNotice;
      if (message) AccessibilityInfo.announceForAccessibility(message);
    }
  }, [notice, panelNotice, result]);

  return (
    <>
      {suggestions.status !== 'ready' ? (
        <>
          <View style={styles.status} role="status" accessibilityLiveRegion="polite">
            {suggestions.status === 'loading' ? <ActivityIndicator color={color.green} /> : null}
            <Text style={styles.muted}>{panelNotice}</Text>
          </View>
          {suggestions.status === 'unavailable' ? (
            <View style={styles.action}>
              <VisitAction title="Повторить" icon="refresh-outline" secondary onPress={() => {
                setSuggestions({ status: 'loading' });
                setAttempt((value) => value + 1);
              }} />
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.suggestions}>
            {suggestions.suggestions.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ disabled: asking }}
                disabled={asking}
                onPress={() => void ask({ topic_id: item.id })}
                style={(state) => [styles.suggestion, (state.pressed || asking) && styles.dimmed,
                  'focused' in state && state.focused === true && styles.focus]}
              >
                <Text style={styles.suggestionText}>{item.question}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Свой вопрос</Text>
            <View style={styles.askRow}>
              <TextInput
                value={draft}
                accessibilityLabel="Свой вопрос о животном"
                placeholder="Чем питается?"
                placeholderTextColor={color.muted}
                maxLength={MAX_QUESTION_LENGTH}
                autoComplete="off"
                importantForAutofill="no"
                autoCorrect={false}
                spellCheck={false}
                editable={!asking}
                returnKeyType="send"
                onChangeText={(text) => {
                  setDraft(text);
                  if (result?.status === 'unavailable' && 'question' in result.retry) setResult(null);
                }}
                onSubmitEditing={submit}
                style={styles.input}
              />
              <View style={styles.action}>
                <VisitAction title="Спросить" icon="send-outline" onPress={submit} disabled={!canSubmit} />
              </View>
            </View>
          </View>

          <View role="status" accessibilityLiveRegion="polite">
            {notice ? (
              <View style={styles.status}>
                {asking ? <ActivityIndicator color={color.green} /> : null}
                <Text style={styles.muted}>{notice}</Text>
              </View>
            ) : null}
            {result?.status === 'answered' ? <AnswerQuote result={result} /> : null}
          </View>
          {result?.status === 'unavailable' ? (
            <View style={styles.action}>
              <VisitAction title="Повторить" icon="refresh-outline" secondary onPress={() => void ask(result.retry)} />
            </View>
          ) : null}
        </>
      )}
    </>
  );
}

type AnimalGuideProps = { animalId: number; isGuest?: boolean };

function GuideDisclosure({ animalId, isGuest }: AnimalGuideProps) {
  const [expanded, setExpanded] = useState(false);
  const sectionId = `animal-guide-${useId()}`;
  const webRelationship = Platform.OS === 'web' && expanded ? { 'aria-controls': sectionId } : {};

  return (
    <View style={styles.root}>
      <Pressable
        {...webRelationship}
        accessibilityRole="button"
        aria-expanded={expanded}
        accessibilityLabel="Спросить гида"
        onPress={() => setExpanded((open) => !open)}
        style={(state) => [styles.trigger, state.pressed && styles.dimmed,
          'focused' in state && state.focused === true && styles.focus]}
      >
        <Ionicons name="chatbubble-ellipses-outline" size={19} color={color.green} />
        <Text style={styles.triggerText}>Спросить гида</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={color.green} />
      </Pressable>
      {expanded ? (
        <View nativeID={sectionId} role="region" accessibilityLabel="Гид по животному" style={styles.panel}>
          {isGuest ? <Text style={styles.muted}>Войдите в аккаунт, чтобы спросить гида.</Text> : <GuidePanel animalId={animalId} />}
        </View>
      ) : null}
    </View>
  );
}

export function AnimalGuide(props: AnimalGuideProps) {
  return <GuideDisclosure key={`${props.animalId}-${Boolean(props.isGuest)}`} {...props} />;
}

const styles = StyleSheet.create({
  root: { borderTopWidth: 1, borderTopColor: color.border, paddingVertical: 4 },
  trigger: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  triggerText: { color: color.green, fontFamily: 'SNPro-Bold', fontSize: 16, flexShrink: 1 },
  panel: { paddingTop: 6, paddingBottom: 8, gap: 12 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestion: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%', borderRadius: 8, backgroundColor: color.mint },
  suggestionText: { color: color.green, fontSize: 15, fontFamily: 'SNPro-SemiBold' },
  form: { gap: 6 },
  askRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  label: { color: color.ink, fontSize: 15, fontFamily: 'SNPro-Bold' },
  input: { flexBasis: 142, flexGrow: 1, minWidth: 0, minHeight: 48, borderColor: color.border, borderWidth: 1, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 12, color: color.ink, fontSize: 16, fontFamily: 'SNPro-Regular' },
  action: { alignSelf: 'flex-start', maxWidth: '100%' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  muted: { color: color.muted, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  answer: { gap: 6 },
  quote: { borderLeftWidth: 2, borderLeftColor: color.green, paddingLeft: 10, color: color.ink, fontSize: 16, lineHeight: 23 },
  dimmed: { opacity: 0.55 },
  focus: { outlineColor: color.green, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
});
