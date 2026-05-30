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
import { AgeCategoryInput, AnimalInput, CreateWithUndo, KindInput, LockedOnEdit } from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Название" />,
];

export function DescriptionList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'DESC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" emptyText="По виду" />
        <ReferenceField source="kind_id" reference="kinds" label="Вид" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function DescriptionShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <ReferenceField source="animal_id" reference="animals" label="Животное" emptyText="По виду" />
        <ReferenceField source="kind_id" reference="kinds" label="Вид" />
        <ReferenceField source="age_category_id" reference="ageCategories" label="Возраст" />
        <TextField source="text" label="Текст" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function DescriptionCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <AnimalInput />
        <KindInput required />
        <AgeCategoryInput required />
        <TextInput source="text" label="Текст" validate={required()} multiline minRows={8} fullWidth />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function DescriptionEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <LockedOnEdit>
          <AnimalInput />
          <KindInput required />
        </LockedOnEdit>
        <AgeCategoryInput required />
        <TextInput source="text" label="Текст" validate={required()} multiline minRows={8} fullWidth />
      </SimpleForm>
    </Edit>
  );
}
