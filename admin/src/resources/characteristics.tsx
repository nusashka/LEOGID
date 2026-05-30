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
import { CreateWithUndo, IconUploadInput, ImagePreviewField, ZooInput } from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Название" />,
];

export function CharacteristicList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'name', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <TextField source="unit" label="Ед. изм." />
        <ReferenceField source="zoo_id" reference="zoo" label="Зоопарк" emptyText="Глобальная" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="characteristic_icons" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function CharacteristicShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <TextField source="unit" label="Ед. изм." />
        <ReferenceField source="zoo_id" reference="zoo" label="Зоопарк" emptyText="Глобальная" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="characteristic_icons" size="large" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function CharacteristicCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="unit" label="Ед. изм." />
        <ZooInput />
        <IconUploadInput />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function CharacteristicEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="unit" label="Ед. изм." />
        <ZooInput />
        <IconUploadInput />
      </SimpleForm>
    </Edit>
  );
}
