import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Radio,
  Stack,
  TextField as MuiTextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BooleanField,
  CreateBase,
  Datagrid,
  DateField,
  Edit,
  EditButton,
  List,
  NumberField,
  NumberInput,
  ReferenceField,
  ReferenceInput,
  SaveButton,
  SelectInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  Toolbar,
  required,
  type Identifier,
  type RaRecord,
  useGetList,
  useInput,
  useNotify,
} from 'react-admin';
import { useWatch } from 'react-hook-form';
import type { QuestionDraft } from './QuestionDraftDialog';
import {
  ActiveInput,
  CreateWithUndo,
  OrderInput,
  QuestionTypeInput,
  QuizInput,
} from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <ReferenceInput key="quiz_id" source="quiz_id" reference="quizzes" label="Викторина">
    <SelectInput optionText="title" />
  </ReferenceInput>,
  <QuestionTypeInput key="question_type_id" />,
];

interface QuestionTypeRecord extends RaRecord {
  code?: string | number;
  description?: string | null;
  name?: string;
}

interface AnswerRow {
  id: string;
  isCorrect: boolean;
  text: string;
}

interface QuestionFormFieldsProps {
  includeQuizInput?: boolean;
}

interface QuestionCreateDialogProps {
  draft?: QuestionDraft;
  defaultOrder?: number;
  onClose: () => void;
  onCreated?: (record: RaRecord) => void;
  open: boolean;
  quizId: Identifier;
}

let answerRowCounter = 0;

const defaultQuestionValues = {
  answers: [],
  correct_answers: [],
  is_active: true,
  order: 0,
  points: 10,
};

function createAnswerRow(text = '', isCorrect = false): AnswerRow {
  answerRowCounter += 1;

  return {
    id: `answer-${answerRowCounter}`,
    isCorrect,
    text,
  };
}

function normalizeTextArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (item == null ? '' : String(item).trim()))
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    return value
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function dedupeTexts(values: string[]): string[] {
  return values.filter((value, index, array) => array.indexOf(value) === index);
}

function buildAnswerRows(answersValue: unknown, correctAnswersValue: unknown): AnswerRow[] {
  const answers = dedupeTexts(normalizeTextArray(answersValue));
  const correctAnswers = dedupeTexts(normalizeTextArray(correctAnswersValue));
  const correctAnswerSet = new Set(correctAnswers);
  const rows = answers.map((answer) => createAnswerRow(answer, correctAnswerSet.has(answer)));

  correctAnswers.forEach((answer) => {
    if (!answers.includes(answer)) {
      rows.push(createAnswerRow(answer, true));
    }
  });

  while (rows.length < 2) {
    rows.push(createAnswerRow());
  }

  return rows;
}

function serializeAnswerValues(answersValue: unknown, correctAnswersValue: unknown): string {
  return JSON.stringify({
    answers: normalizeTextArray(answersValue),
    correct_answers: normalizeTextArray(correctAnswersValue),
  });
}

function getQuestionTypeText(questionType: QuestionTypeRecord | undefined): string {
  if (!questionType) {
    return '';
  }

  return [
    questionType.code,
    questionType.name,
    questionType.description,
  ]
    .filter((value) => value != null)
    .map((value) => String(value).toLocaleLowerCase('ru-RU'))
    .join(' ');
}

function isMultipleQuestionType(questionType: QuestionTypeRecord | undefined): boolean {
  const text = getQuestionTypeText(questionType);

  return (
    text.includes('multiple') ||
    text.includes('multi') ||
    text.includes('many') ||
    text.includes('several') ||
    text.includes('множе') ||
    text.includes('несколь')
  );
}

function isSingleQuestionType(questionType: QuestionTypeRecord | undefined): boolean {
  const text = getQuestionTypeText(questionType);

  return (
    text.includes('single') ||
    text.includes('one') ||
    text.includes('true') ||
    text.includes('false') ||
    text.includes('один') ||
    text.includes('правда') ||
    text.includes('ложь') ||
    text.includes('верно') ||
    text.includes('неверно')
  );
}

function isBooleanQuestionType(questionType: QuestionTypeRecord | undefined): boolean {
  const text = getQuestionTypeText(questionType);

  return (
    text.includes('true') ||
    text.includes('false') ||
    text.includes('boolean') ||
    text.includes('булев') ||
    text.includes('правда') ||
    text.includes('ложь') ||
    text.includes('верно') ||
    text.includes('неверно')
  );
}

function getQuestionTypeMode(questionType: QuestionTypeRecord | undefined): 'multiple' | 'single' | null {
  if (isBooleanQuestionType(questionType)) {
    return 'single';
  }

  if (isMultipleQuestionType(questionType)) {
    return 'multiple';
  }

  if (isSingleQuestionType(questionType)) {
    return 'single';
  }

  return null;
}

function validateAnswers(value: unknown) {
  return normalizeTextArray(value).length >= 2
    ? undefined
    : 'Добавьте минимум два варианта ответа';
}

function validateCorrectAnswers(value: unknown) {
  return normalizeTextArray(value).length > 0
    ? undefined
    : 'Отметьте правильный ответ';
}

function QuestionAnswersInput() {
  const answersInput = useInput<string[]>({
    source: 'answers',
    validate: validateAnswers,
  });
  const correctAnswersInput = useInput<string[]>({
    source: 'correct_answers',
    validate: validateCorrectAnswers,
  });
  const questionTypeId = useWatch({ name: 'question_type_id' });
  const {
    data: questionTypes = [],
  } = useGetList<QuestionTypeRecord>('questionTypes', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const selectedQuestionType = questionTypes.find(
    (questionType) => String(questionType.id) === String(questionTypeId),
  );
  const inferredMode = getQuestionTypeMode(selectedQuestionType);
  const [manualMode, setManualMode] = useState<'single' | 'multiple' | null>(null);
  const answerValuesSnapshot = serializeAnswerValues(
    answersInput.field.value,
    correctAnswersInput.field.value,
  );
  const [rows, setRows] = useState<AnswerRow[]>(() =>
    buildAnswerRows(answersInput.field.value, correctAnswersInput.field.value),
  );
  const lastEmittedValueRef = useRef<string | undefined>(undefined);
  const mode = inferredMode ?? manualMode ?? 'single';
  const allowMultipleCorrect = mode === 'multiple';
  const filledAnswers = rows.map((row) => row.text.trim()).filter(Boolean);
  const duplicateAnswers = filledAnswers.filter(
    (answer, index, answers) => answers.indexOf(answer) !== index,
  );
  const selectedCorrectCount = rows.filter((row) => row.isCorrect && row.text.trim()).length;
  const answersError = answersInput.fieldState.error?.message;
  const correctAnswersError = correctAnswersInput.fieldState.error?.message;

  useEffect(() => {
    setManualMode(null);
  }, [questionTypeId]);

  useEffect(() => {
    if (answerValuesSnapshot === lastEmittedValueRef.current) {
      return;
    }

    setRows(buildAnswerRows(answersInput.field.value, correctAnswersInput.field.value));
    lastEmittedValueRef.current = answerValuesSnapshot;
  }, [answerValuesSnapshot, answersInput.field.value, correctAnswersInput.field.value]);

  const emitRows = (nextRows: AnswerRow[], nextAllowMultipleCorrect = allowMultipleCorrect) => {
    const answers = dedupeTexts(nextRows.map((row) => row.text.trim()).filter(Boolean));
    const correctAnswers = dedupeTexts(
      nextRows
        .filter((row) => row.isCorrect)
        .map((row) => row.text.trim())
        .filter((answer) => answer && answers.includes(answer)),
    );
    const nextCorrectAnswers = nextAllowMultipleCorrect
      ? correctAnswers
      : correctAnswers.slice(0, 1);

    lastEmittedValueRef.current = serializeAnswerValues(answers, nextCorrectAnswers);
    answersInput.field.onChange(answers);
    correctAnswersInput.field.onChange(nextCorrectAnswers);
  };

  const updateRows = (getNextRows: (currentRows: AnswerRow[]) => AnswerRow[]) => {
    setRows((currentRows) => {
      const nextRows = getNextRows(currentRows);
      emitRows(nextRows);
      return nextRows;
    });
  };

  useEffect(() => {
    if (allowMultipleCorrect) {
      return;
    }

    const firstCorrectRow = rows.find((row) => row.isCorrect);
    const hasMultipleCorrectRows = rows.filter((row) => row.isCorrect).length > 1;

    if (!firstCorrectRow || !hasMultipleCorrectRows) {
      return;
    }

    const nextRows = rows.map((row) => ({
      ...row,
      isCorrect: row.id === firstCorrectRow.id,
    }));

    setRows(nextRows);
    emitRows(nextRows, false);
  }, [allowMultipleCorrect, rows]);

  useEffect(() => {
    if (!isBooleanQuestionType(selectedQuestionType)) {
      return;
    }

    const hasAnyAnswerText = rows.some((row) => row.text.trim());

    if (hasAnyAnswerText) {
      return;
    }

    const nextRows = [
      createAnswerRow('Правда', true),
      createAnswerRow('Ложь', false),
    ];

    setRows(nextRows);
    emitRows(nextRows, false);
  }, [selectedQuestionType, rows]);

  const handleTextChange = (rowId: string, text: string) => {
    updateRows((currentRows) =>
      currentRows.map((row) => (
        row.id === rowId
          ? { ...row, text }
          : row
      )),
    );
  };

  const handleCorrectChange = (rowId: string) => {
    updateRows((currentRows) =>
      currentRows.map((row) => {
        if (allowMultipleCorrect) {
          return row.id === rowId
            ? { ...row, isCorrect: !row.isCorrect }
            : row;
        }

        return {
          ...row,
          isCorrect: row.id === rowId,
        };
      }),
    );
  };

  const handleModeChange = (_event: unknown, nextMode: 'single' | 'multiple' | null) => {
    if (!nextMode || inferredMode) {
      return;
    }

    setManualMode(nextMode);

    if (nextMode === 'single') {
      const firstCorrectRow = rows.find((row) => row.isCorrect);
      const nextRows = rows.map((row) => ({
        ...row,
        isCorrect: firstCorrectRow ? row.id === firstCorrectRow.id : row.isCorrect,
      }));

      setRows(nextRows);
      emitRows(nextRows, false);
    }
  };

  const handleAddAnswer = () => {
    updateRows((currentRows) => [...currentRows, createAnswerRow()]);
  };

  const handleRemoveAnswer = (rowId: string) => {
    updateRows((currentRows) => {
      if (currentRows.length <= 2) {
        return currentRows;
      }

      return currentRows.filter((row) => row.id !== rowId);
    });
  };

  const helperText = useMemo(() => {
    if (!selectedQuestionType) {
      return 'Выберите тип вопроса, затем отметьте правильный вариант.';
    }

    if (allowMultipleCorrect) {
      return 'Для этого типа можно отметить несколько правильных ответов.';
    }

    return 'Для этого типа будет сохранен один правильный ответ.';
  }, [allowMultipleCorrect, selectedQuestionType]);

  return (
    <Box sx={{ my: 2, width: '100%' }}>
      <Stack spacing={1.5}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.5}
          sx={{ alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between' }}
        >
          <Box>
            <Typography variant="subtitle1">Ответы</Typography>
            <Typography color="text.secondary" variant="body2">
              {helperText}
            </Typography>
          </Box>
          <ToggleButtonGroup
            exclusive
            onChange={handleModeChange}
            size="small"
            value={mode}
          >
            <ToggleButton disabled={Boolean(inferredMode)} value="single">
              Один ответ
            </ToggleButton>
            <ToggleButton disabled={Boolean(inferredMode)} value="multiple">
              Несколько
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Stack spacing={1}>
          {rows.map((row, index) => (
            <Paper
              key={row.id}
              variant="outlined"
              sx={{
                borderRadius: 1,
                p: 1,
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
              >
                <FormControlLabel
                  control={allowMultipleCorrect ? (
                    <Checkbox
                      checked={row.isCorrect}
                      onChange={() => handleCorrectChange(row.id)}
                    />
                  ) : (
                    <Radio
                      checked={row.isCorrect}
                      onChange={() => handleCorrectChange(row.id)}
                    />
                  )}
                  label="Правильный"
                  sx={{ minWidth: 132 }}
                />
                <MuiTextField
                  label={`Ответ ${index + 1}`}
                  onBlur={() => {
                    answersInput.field.onBlur();
                    correctAnswersInput.field.onBlur();
                  }}
                  onChange={(event) => handleTextChange(row.id, event.target.value)}
                  value={row.text}
                  fullWidth
                />
                <Tooltip title="Удалить ответ">
                  <span>
                    <IconButton
                      aria-label="Удалить ответ"
                      color="error"
                      disabled={rows.length <= 2}
                      onClick={() => handleRemoveAnswer(row.id)}
                      type="button"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            </Paper>
          ))}
        </Stack>

        <Box>
          <Button
            onClick={handleAddAnswer}
            startIcon={<AddIcon />}
            type="button"
            variant="outlined"
          >
            Добавить ответ
          </Button>
        </Box>

        {duplicateAnswers.length > 0 ? (
          <Alert severity="warning">
            Есть повторяющиеся варианты. При сохранении одинаковые ответы будут объединены.
          </Alert>
        ) : null}
        {filledAnswers.length < 2 ? (
          <Alert severity="error">Нужно минимум два заполненных варианта ответа.</Alert>
        ) : null}
        {selectedCorrectCount === 0 ? (
          <Alert severity="error">Отметьте правильный ответ.</Alert>
        ) : null}
        {!allowMultipleCorrect && selectedCorrectCount > 1 ? (
          <Alert severity="warning">Для режима с одним ответом будет сохранен первый отмеченный вариант.</Alert>
        ) : null}
        {selectedQuestionType && !inferredMode && allowMultipleCorrect ? (
          <Alert severity="warning">
            Чтобы приложение разрешило выбрать несколько вариантов, у типа вопроса должно быть указание на несколько ответов.
          </Alert>
        ) : null}
        {answersError || correctAnswersError ? (
          <Typography color="error" variant="caption">
            {[answersError, correctAnswersError].filter(Boolean).join(' ')}
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

function QuestionDialogToolbar({ onCancel }: { onCancel: () => void }) {
  return (
    <Toolbar sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
      <Button onClick={onCancel} type="button">
        Отмена
      </Button>
      <SaveButton alwaysEnable />
    </Toolbar>
  );
}

export function QuestionFormFields({ includeQuizInput = true }: QuestionFormFieldsProps) {
  return (
    <>
      {includeQuizInput ? <QuizInput /> : null}
      <TextInput source="text" label="Вопрос" validate={required()} multiline minRows={3} fullWidth />
      <QuestionTypeInput required />
      <QuestionAnswersInput />
      <TextInput source="explanation" label="Пояснение" multiline fullWidth />
      <TextInput source="hint" label="Подсказка" multiline fullWidth />
      <NumberInput source="points" label="Баллы" min={1} max={100} defaultValue={10} />
      <OrderInput />
      <ActiveInput />
    </>
  );
}

export function QuestionCreateDialog({
  draft,
  defaultOrder = 0,
  onClose,
  onCreated,
  open,
  quizId,
}: QuestionCreateDialogProps) {
  const notify = useNotify();

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Новый вопрос</DialogTitle>
      <DialogContent sx={{ p: 0 }}>
        {open ? (
          <CreateBase
            redirect={false}
            resource="questions"
            mutationOptions={{
              onSuccess: (record) => {
                notify('Вопрос добавлен', {
                  type: 'info',
                  autoHideDuration: 10000,
                });
                onCreated?.(record);
                onClose();
              },
            }}
          >
            <SimpleForm
              defaultValues={{
                ...defaultQuestionValues,
                ...(draft && {
                  text: draft.text,
                  answers: draft.answers,
                  correct_answers: [draft.correct_answer],
                  explanation: draft.explanation,
                  is_active: false,
                }),
                order: defaultOrder,
                quiz_id: quizId,
              }}
              toolbar={<QuestionDialogToolbar onCancel={onClose} />}
              sx={{ px: 3, pb: 2 }}
            >
              <QuestionFormFields includeQuizInput={false} />
            </SimpleForm>
          </CreateBase>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function QuestionList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'order', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <ReferenceField source="quiz_id" reference="quizzes" label="Викторина" />
        <TextField source="text" label="Вопрос" />
        <ReferenceField source="question_type_id" reference="questionTypes" label="Тип" />
        <NumberField source="points" label="Баллы" />
        <NumberField source="order" label="Порядок" />
        <BooleanField source="is_active" label="Активно" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function QuestionShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <ReferenceField source="quiz_id" reference="quizzes" label="Викторина" />
        <TextField source="text" label="Вопрос" />
        <ReferenceField source="question_type_id" reference="questionTypes" label="Тип" />
        <TextField source="answers" label="Ответы" />
        <TextField source="correct_answers" label="Правильные ответы" />
        <TextField source="explanation" label="Пояснение" />
        <TextField source="hint" label="Подсказка" />
        <NumberField source="points" label="Баллы" />
        <NumberField source="order" label="Порядок" />
        <BooleanField source="is_active" label="Активно" />
        <DateField source="created_at" label="Создано" showTime />
        <DateField source="updated_at" label="Обновлено" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function QuestionCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm defaultValues={defaultQuestionValues}>
        <QuestionFormFields />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function QuestionEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <QuestionFormFields includeQuizInput={false} />
      </SimpleForm>
    </Edit>
  );
}
