import {
  Datagrid,
  DateField,
  Edit,
  EditButton,
  FileInput,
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
import { CoordinateMapInput } from '../components/CoordinateMapInput';
import {
  ContactInfoField,
  ContactInfoInput,
  CreateWithUndo,
  IconUploadInput,
  ImageFilePreview,
  ImagePreviewField,
  ZooAddressInputs,
} from './common';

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
        <NumberField source="latitude" label="Широта" />
        <NumberField source="longitude" label="Долгота" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="zoo_icons" />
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
        <ContactInfoField source="contact_info" label="Контакты" />
        <ReferenceField source="city_id" reference="cities" label="Город" />
        <ReferenceField source="street_id" reference="streets" label="Улица" />
        <ReferenceField source="house_id" reference="houses" label="Дом" />
        <NumberField source="latitude" label="Широта" />
        <NumberField source="longitude" label="Долгота" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="zoo_icons" size="large" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function ZooCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="phone_num" label="Телефон" validate={required()} />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <ContactInfoInput source="contact_info" label="Контакты" />
        <ZooAddressInputs />
        <CoordinateMapInput />
        <NumberInput source="latitude" label="Широта" validate={required()} min={-90} max={90} />
        <NumberInput source="longitude" label="Долгота" validate={required()} min={-180} max={180} />
        <IconUploadInput />
        <FileInput source="gallery" label="Галерея" multiple accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
          <ImageFilePreview />
        </FileInput>
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function ZooEdit() {
  return (
    <Edit mutationMode="undoable">
      <SimpleForm>
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="phone_num" label="Телефон" validate={required()} />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <ContactInfoInput source="contact_info" label="Контакты" />
        <ZooAddressInputs />
        <CoordinateMapInput />
        <NumberInput source="latitude" label="Широта" validate={required()} min={-90} max={90} />
        <NumberInput source="longitude" label="Долгота" validate={required()} min={-180} max={180} />
        <IconUploadInput />
      </SimpleForm>
    </Edit>
  );
}
