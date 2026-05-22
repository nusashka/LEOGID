import {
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
  AgeCategoryInput,
  AnimalInput,
  AudioPreviewField,
  AudioUploadInput,
  CreateWithUndo,
  OrderInput,
} from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Название" />,
];

export function AudioList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'DESC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <NumberField source="order" label="Порядок" />
        <AudioPreviewField source="audio_filepath" label="Файл" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function AudioShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <TextField source="description" label="Описание" />
        <NumberField source="order" label="Порядок" />
        <AudioPreviewField source="audio_filepath" label="Файл" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function AudioCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <AnimalInput required />
        <AgeCategoryInput required />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <OrderInput />
        <AudioUploadInput />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function AudioEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <AgeCategoryInput required />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <OrderInput />
        <AudioUploadInput />
      </SimpleForm>
    </Edit>
  );
}
