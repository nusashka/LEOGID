import {
  Create,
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
import { IconUploadInput, ZooInput } from './common';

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
        <TextField source="icon_filepath" label="Иконка" />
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
        <TextField source="icon_filepath" label="Иконка" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function CharacteristicCreate() {
  return (
    <Create>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="unit" label="Ед. изм." />
        <ZooInput />
        <IconUploadInput />
      </SimpleForm>
    </Create>
  );
}

export function CharacteristicEdit() {
  return (
    <Edit mutationMode="pessimistic">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="unit" label="Ед. изм." />
        <ZooInput />
        <IconUploadInput />
      </SimpleForm>
    </Edit>
  );
}
