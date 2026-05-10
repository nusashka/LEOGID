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
import { IconUploadInput, KindInput, ZooInput } from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Имя" />,
];

export function AnimalList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'name', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Имя" />
        <ReferenceField source="kind_id" reference="kinds" label="Вид" />
        <ReferenceField source="zoo_id" reference="zoo" label="Зоопарк" />
        <TextField source="description_short" label="Кратко" />
        <TextField source="icon_filepath" label="Иконка" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function AnimalShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Имя" />
        <ReferenceField source="kind_id" reference="kinds" label="Вид" />
        <ReferenceField source="zoo_id" reference="zoo" label="Зоопарк" />
        <TextField source="description_short" label="Краткое описание" />
        <TextField source="icon_filepath" label="Иконка" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function AnimalCreate() {
  return (
    <Create>
      <SimpleForm>
        <TextInput source="name" label="Имя" validate={required()} fullWidth />
        <KindInput required />
        <ZooInput required />
        <TextInput source="description_short" label="Краткое описание" multiline fullWidth />
        <IconUploadInput />
      </SimpleForm>
    </Create>
  );
}

export function AnimalEdit() {
  return (
    <Edit mutationMode="pessimistic">
      <SimpleForm>
        <TextInput source="name" label="Имя" validate={required()} fullWidth />
        <KindInput required />
        <ZooInput required />
        <TextInput source="description_short" label="Краткое описание" multiline fullWidth />
        <IconUploadInput />
      </SimpleForm>
    </Edit>
  );
}
