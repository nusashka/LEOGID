import {
  BooleanField,
  Datagrid,
  DateField,
  Edit,
  EditButton,
  List,
  NumberField,
  NumberInput,
  ReferenceField,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
} from 'react-admin';
import {
  ActiveInput,
  CreateWithUndo,
  OrderInput,
  QuestionTypeInput,
  QuizInput,
  StringArrayInput,
} from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="quiz_id" source="quiz_id" label="ID викторины" />,
];

export function QuestionList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'order', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <ReferenceField source="quiz_id" reference="quizzes" label="Викторина" />
        <TextField source="text" label="Вопрос" />
        <ReferenceField source="question_type_id" reference="questionTypes" label="Тип" />
        <NumberInput source="points" label="Баллы" min={1} max={100} defaultValue={10} />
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
      <SimpleForm>
        <QuizInput />
        <TextInput source="text" label="Вопрос" validate={required()} multiline minRows={3} fullWidth />
        <QuestionTypeInput required />
        <StringArrayInput source="answers" label="Ответы" validate={required()} />
        <StringArrayInput source="correct_answers" label="Правильные ответы" validate={required()} />
        <TextInput source="explanation" label="Пояснение" multiline fullWidth />
        <TextInput source="hint" label="Подсказка" multiline fullWidth />
        <NumberField source="points" label="Баллы" />
        <OrderInput />
        <ActiveInput />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function QuestionEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="text" label="Вопрос" validate={required()} multiline minRows={3} fullWidth />
        <QuestionTypeInput required />
        <StringArrayInput source="answers" label="Ответы" validate={required()} />
        <StringArrayInput source="correct_answers" label="Правильные ответы" validate={required()} />
        <TextInput source="explanation" label="Пояснение" multiline fullWidth />
        <TextInput source="hint" label="Подсказка" multiline fullWidth />
        <OrderInput />
        <ActiveInput />
      </SimpleForm>
    </Edit>
  );
}
