import {
  Create,
  Datagrid,
  DateField,
  Edit,
  EditButton,
  FileField,
  FileInput,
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
import { IconUploadInput, JsonTextInput, ZooAddressInputs } from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Название" />,
  <TextInput key="phone_num" source="phone_num" label="Телефон" />,
];

export function ZooList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'name', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <TextField source="phone_num" label="Телефон" />
        <ReferenceField source="city_id" reference="cities" label="Город" />
        <ReferenceField source="street_id" reference="streets" label="Улица" />
        <ReferenceField source="house_id" reference="houses" label="Дом" />
        <TextField source="icon_filepath" label="Иконка" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function ZooShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Название" />
        <TextField source="phone_num" label="Телефон" />
        <TextField source="description" label="Описание" />
        <ReferenceField source="city_id" reference="cities" label="Город" />
        <ReferenceField source="street_id" reference="streets" label="Улица" />
        <ReferenceField source="house_id" reference="houses" label="Дом" />
        <TextField source="icon_filepath" label="Иконка" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function ZooCreate() {
  return (
    <Create>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="phone_num" label="Телефон" validate={required()} />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <JsonTextInput source="contact_info" label="Контакты JSON" />
        <ZooAddressInputs />
        <IconUploadInput />
        <FileInput source="gallery" label="Галерея" multiple accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
          <FileField source="src" title="title" />
        </FileInput>
      </SimpleForm>
    </Create>
  );
}

export function ZooEdit() {
  return (
    <Edit mutationMode="pessimistic">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="phone_num" label="Телефон" validate={required()} />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <JsonTextInput source="contact_info" label="Контакты JSON" />
        <ZooAddressInputs />
        <IconUploadInput />
      </SimpleForm>
    </Edit>
  );
}
