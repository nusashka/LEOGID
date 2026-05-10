import {
  Create,
  Datagrid,
  Edit,
  EditButton,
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

const filters = [<TextInput key="q" source="q" label="Поиск" alwaysOn />];

export function ClassifierList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'ASC' }}>
      <Datagrid rowClick="show" bulkActionButtons={false}>
        <NumberField source="id" label="ID" />
        <NumberField source="code" label="Код" />
        <TextField source="name" label="Название" />
        <TextField source="description" label="Описание" />
        <EditButton />
      </Datagrid>
    </List>
  );
}

export function ClassifierShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <NumberField source="code" label="Код" />
        <TextField source="name" label="Название" />
        <TextField source="description" label="Описание" />
      </SimpleShowLayout>
    </Show>
  );
}

export function ClassifierCreate() {
  return (
    <Create>
      <SimpleForm>
        <NumberInput source="code" label="Код" validate={required()} />
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="description" label="Описание" multiline fullWidth />
      </SimpleForm>
    </Create>
  );
}

export function ClassifierEdit() {
  return (
    <Edit mutationMode="pessimistic">
      <SimpleForm>
        <NumberInput source="code" label="Код" validate={required()} />
        <TextInput source="name" label="Название" validate={required()} fullWidth />
        <TextInput source="description" label="Описание" multiline fullWidth />
      </SimpleForm>
    </Edit>
  );
}
