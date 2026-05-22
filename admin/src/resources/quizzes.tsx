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
} from 'react-admin';
import {
  ActiveInput,
  AgeCategoryInput,
  AnimalInput,
  CreateWithUndo,
  IconUploadInput,
  ImagePreviewField,
} from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="title" source="title" label="Название" />,
];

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
      </SimpleForm>
    </Edit>
  );
}
