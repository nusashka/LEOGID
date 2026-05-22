import {
  Datagrid,
  FileInput,
  List,
  NumberField,
  NumberInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
} from 'react-admin';
import { CreateWithUndo, ImageFilePreview, ImagePreviewField } from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="content_type" source="content_type" label="Тип объекта" />,
];

export function PhotoList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'DESC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="filename" label="Файл" />
        <TextField source="content_type" label="Тип" />
        <NumberField source="object_id" label="ID объекта" />
        <TextField source="description" label="Описание" />
        <ImagePreviewField source="file_path" label="Фото" uploadFolder="photos" />
      </Datagrid>
    </List>
  );
}

export function PhotoShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <ImagePreviewField source="file_path" label="Фото" uploadFolder="photos" size="large" />
        <TextField source="filename" label="Файл" />
        <TextField source="file_path" label="Путь" />
        <TextField source="content_type" label="Тип объекта" />
        <NumberField source="object_id" label="ID объекта" />
        <TextField source="description" label="Описание" />
      </SimpleShowLayout>
    </Show>
  );
}

export function PhotoCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="content_type" label="Тип объекта" validate={required()} />
        <NumberInput source="object_id" label="ID объекта" validate={required()} min={1} />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <FileInput source="file" label="Фото" validate={required()} accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
          <ImageFilePreview />
        </FileInput>
      </SimpleForm>
    </CreateWithUndo>
  );
}
