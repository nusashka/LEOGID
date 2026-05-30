import {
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
  useDataProvider,
  useNotify,
  type RaRecord,
} from 'react-admin';
import { useRef } from 'react';
import { CoordinateMapInput } from '../components/CoordinateMapInput';
import {
  ContactInfoField,
  ContactInfoInput,
  CreateWithUndo,
  IconUploadInput,
  ImagePreviewField,
  ZooAddressInputs,
} from './common';
import {
  AttachedPhotoGallery,
  PhotoGalleryInput,
  createAttachedPhotos,
} from './photos';

interface ZooCreateFormData extends RaRecord {
  gallery?: unknown;
}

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
        <AttachedPhotoGallery contentType="zoo" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function ZooCreate() {
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const pendingFormData = useRef<ZooCreateFormData | null>(null);

  const handleTransform = (data: ZooCreateFormData) => {
    pendingFormData.current = data;
    return data;
  };

  const handleSuccess = async (zoo: RaRecord) => {
    const formData = pendingFormData.current;
    pendingFormData.current = null;

    if (!formData?.gallery || !zoo.id) {
      return;
    }

    try {
      const createdCount = await createAttachedPhotos({
        contentType: 'zoo',
        dataProvider,
        files: formData.gallery,
        objectId: zoo.id,
      });

      if (createdCount > 0) {
        notify(`Фото добавлены: ${createdCount}`, {
          type: 'info',
          autoHideDuration: 10000,
        });
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Зоопарк создан, но фото добавить не удалось', {
        type: 'warning',
        autoHideDuration: 10000,
      });
    }
  };

  return (
    <CreateWithUndo transform={handleTransform} mutationOptions={{ onSuccess: handleSuccess }}>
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
        <PhotoGalleryInput />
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
        <AttachedPhotoGallery contentType="zoo" />
      </SimpleForm>
    </Edit>
  );
}
