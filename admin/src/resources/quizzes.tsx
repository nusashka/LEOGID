import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import {
  BooleanField,
  Datagrid,
  DateField,
  Edit,
  EditButton,
  List,
  NumberField,
  ReferenceField,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
  type Identifier,
  type RaRecord,
  useGetList,
  useRecordContext,
  useRedirect,
  useRefresh,
} from 'react-admin';
import {
  ActiveInput,
  AgeCategoryInput,
  AnimalInput,
  CreateWithUndo,
  IconUploadInput,
  ImagePreviewField,
} from './common';
import { QuestionCreateDialog } from './questions';
import { QuestionDraftDialog, type QuestionDraft } from './QuestionDraftDialog';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="title" source="title" label="Название" />,
];

interface QuizQuestionRecord extends RaRecord {
  answers?: unknown;
  correct_answers?: unknown;
  is_active?: boolean;
  order?: number;
  points?: number;
  question_type_name?: string;
  text?: string;
}

function getTextArray(value: unknown): string[] {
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

function getNextQuestionOrder(questions: QuizQuestionRecord[]): number {
  const maxOrder = questions.reduce((maxValue, question) => {
    const order = Number(question.order);
    return Number.isFinite(order) ? Math.max(maxValue, order) : maxValue;
  }, 0);

  return maxOrder + 1;
}

function formatAnswerList(value: unknown): string {
  const answers = getTextArray(value);
  return answers.length > 0 ? answers.join(', ') : 'Не заполнено';
}

function QuizQuestionsPanel() {
  const quiz = useRecordContext<RaRecord>();
  const redirect = useRedirect();
  const refresh = useRefresh();
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [draft, setDraft] = useState<QuestionDraft>();
  const quizId = quiz?.id as Identifier | undefined;
  const {
    data: questions = [],
    error,
    isPending,
  } = useGetList<QuizQuestionRecord>('questions', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'order', order: 'ASC' },
    filter: quizId == null ? {} : { quiz_id: quizId },
  }, {
    enabled: quizId != null,
  });

  if (quizId == null) {
    return null;
  }

  const handleEditQuestion = (question: QuizQuestionRecord) => {
    redirect('edit', 'questions', question.id);
  };

  return (
    <Box sx={{ mt: 3, width: '100%' }}>
      <Paper variant="outlined" sx={{ borderRadius: 1, p: 2 }}>
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between' }}
          >
            <Box>
              <Typography variant="h6">Вопросы</Typography>
              <Typography color="text.secondary" variant="body2">
                Добавляйте варианты ответов и отмечайте правильные в форме вопроса.
              </Typography>
            </Box>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button type="button" variant="outlined" onClick={() => setDraftOpen(true)}>Черновик с ИИ</Button>
            <Button
              onClick={() => { setDraft(undefined); setCreateOpen(true); }}
              startIcon={<AddIcon />}
              type="button"
              variant="contained"
            >
              Добавить вопрос
            </Button>
            </Stack>
          </Stack>

          {error ? (
            <Alert severity="warning">Не удалось загрузить вопросы викторины.</Alert>
          ) : null}

          {isPending ? (
            <Typography color="text.secondary">Загружаем вопросы...</Typography>
          ) : questions.length === 0 ? (
            <Alert severity="info">У этой викторины пока нет вопросов.</Alert>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: 72 }}>Порядок</TableCell>
                    <TableCell>Вопрос</TableCell>
                    <TableCell>Ответы</TableCell>
                    <TableCell>Правильные</TableCell>
                    <TableCell sx={{ width: 100 }}>Баллы</TableCell>
                    <TableCell sx={{ width: 112 }}>Статус</TableCell>
                    <TableCell align="right" sx={{ width: 64 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {questions.map((question) => (
                    <TableRow key={question.id} hover>
                      <TableCell>{question.order ?? 0}</TableCell>
                      <TableCell>
                        <Typography variant="body2">{question.text}</Typography>
                        {question.question_type_name ? (
                          <Typography color="text.secondary" variant="caption">
                            {question.question_type_name}
                          </Typography>
                        ) : null}
                      </TableCell>
                      <TableCell>{formatAnswerList(question.answers)}</TableCell>
                      <TableCell>{formatAnswerList(question.correct_answers)}</TableCell>
                      <TableCell>{question.points ?? 10}</TableCell>
                      <TableCell>
                        <Chip
                          color={question.is_active === false ? 'default' : 'success'}
                          label={question.is_active === false ? 'Скрыт' : 'Активен'}
                          size="small"
                          variant={question.is_active === false ? 'outlined' : 'filled'}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Редактировать вопрос">
                          <IconButton
                            aria-label="Редактировать вопрос"
                            onClick={() => handleEditQuestion(question)}
                            size="small"
                            type="button"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </Stack>
      </Paper>
      <QuestionCreateDialog
        draft={draft}
        defaultOrder={getNextQuestionOrder(questions)}
        onClose={() => setCreateOpen(false)}
        onCreated={() => refresh()}
        open={isCreateOpen}
        quizId={quizId}
      />
      {draftOpen && <QuestionDraftDialog quizId={quizId} onClose={() => setDraftOpen(false)}
        onUse={(value) => { setDraft(value); setDraftOpen(false); setCreateOpen(true); }} />}
    </Box>
  );
}

export function QuizList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'DESC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="title" label="Название" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <NumberField source="total_questions" label="Вопросов" />
        <BooleanField source="is_active" label="Активно" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function QuizShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="title" label="Название" />
        <TextField source="description" label="Описание" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <NumberField source="total_questions" label="Вопросов" />
        <BooleanField source="is_active" label="Активно" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="quiz_icons" size="large" />
        <QuizQuestionsPanel />
        <DateField source="created_at" label="Создано" showTime />
        <DateField source="updated_at" label="Обновлено" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function QuizCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="title" label="Название" validate={required()} fullWidth />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <AnimalInput required />
        <AgeCategoryInput required />
        <ActiveInput />
        <IconUploadInput />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function QuizEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="title" label="Название" validate={required()} fullWidth />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <AnimalInput required />
        <AgeCategoryInput required />
        <ActiveInput />
        <IconUploadInput />
        <QuizQuestionsPanel />
      </SimpleForm>
    </Edit>
  );
}
