import {
  Alert,
  Box,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import {
  BooleanInput,
  Datagrid,
  DateField,
  Edit,
  EditButton,
  FileInput,
  FormDataConsumer,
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
  useGetList,
  useNotify,
  type RaRecord,
} from 'react-admin';
import { useMemo, useRef } from 'react';
import {
  AudioFilePreview,
  CreateWithUndo,
  IconUploadInput,
  ImagePreviewField,
  KindInput,
  ZooInput,
} from './common';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Имя" />,
];

const AGE_CONTENT_SOURCE = 'age_content';

interface AgeCategoryRecord extends RaRecord {
  code?: string | number;
  description?: string | null;
  name?: string;
}

interface AgeContentValue {
  audio_description?: string;
  audio_enabled?: boolean;
  audio_file?: unknown;
  audio_name?: string;
  audio_order?: number | string | null;
  description_enabled?: boolean;
  description_text?: string;
}

type AgeContentById = Record<string, AgeContentValue | undefined>;

interface AnimalCreateFormData extends RaRecord {
  age_content?: AgeContentById;
  kind_id?: number | string;
  name?: string;
}

function getAgeContent(data: unknown): AgeContentById {
  if (!data || typeof data !== 'object') {
    return {};
  }

  const content = (data as { age_content?: unknown }).age_content;
  return content && typeof content === 'object'
    ? content as AgeContentById
    : {};
}

function trimText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function hasUploadedFile(value: unknown): boolean {
  if (!value) {
    return false;
  }

  if (typeof File !== 'undefined' && value instanceof File) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.some(hasUploadedFile);
  }

  return typeof value === 'object' && 'rawFile' in value && Boolean((value as { rawFile?: unknown }).rawFile);
}

function defaultRelatedName(animalName: unknown, ageCategory: AgeCategoryRecord | undefined, prefix: string): string {
  const animal = trimText(animalName) || 'Животное';
  const age = ageCategory?.name ? ` — ${ageCategory.name}` : '';
  return `${prefix} ${animal}${age}`;
}

function validateAnimalCreate(values: unknown): Record<string, any> | undefined {
  const content = getAgeContent(values);
  const ageErrors: Record<string, Record<string, string>> = {};

  Object.entries(content).forEach(([ageCategoryId, value]) => {
    if (!value) {
      return;
    }

    const fieldErrors: Record<string, string> = {};

    if (value.description_enabled && !trimText(value.description_text)) {
      fieldErrors.description_text = 'Введите текст описания';
    }

    if (value.audio_enabled && !hasUploadedFile(value.audio_file)) {
      fieldErrors.audio_file = 'Прикрепите аудиофайл';
    }

    if (Object.keys(fieldErrors).length > 0) {
      ageErrors[ageCategoryId] = fieldErrors;
    }
  });

  return Object.keys(ageErrors).length > 0
    ? { [AGE_CONTENT_SOURCE]: ageErrors }
    : undefined;
}

function AnimalAgeContentInputs() {
  const {
    data: ageCategories = [],
    error,
    isPending,
  } = useGetList<AgeCategoryRecord>('ageCategories', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });

  if (isPending) {
    return (
      <Box sx={{ py: 2 }}>
        <Typography color="text.secondary">Загружаем возрастные категории...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="warning" sx={{ my: 2 }}>
        Не удалось загрузить возрастные категории. Описания и аудиогиды можно добавить позже в отдельных разделах.
      </Alert>
    );
  }

  if (!ageCategories.length) {
    return (
      <Alert severity="info" sx={{ my: 2 }}>
        Возрастные категории пока не созданы.
      </Alert>
    );
  }

  return (
    <Box sx={{ mt: 2, width: '100%' }}>
      <Divider sx={{ mb: 2 }} />
      <Stack spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h6">Описания и аудиогиды</Typography>
        <Typography color="text.secondary" variant="body2">
          Выберите нужные материалы внутри возрастной категории.
        </Typography>
      </Stack>
      <Stack spacing={2}>
        {ageCategories.map((ageCategory) => {
          const baseSource = `${AGE_CONTENT_SOURCE}.${ageCategory.id}`;
          const ageLabel = ageCategory.name || `Категория #${ageCategory.id}`;

          return (
            <Box
              key={ageCategory.id}
              sx={(theme) => ({
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 2,
                p: 2,
              })}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle1">{ageLabel}</Typography>
                {ageCategory.code != null ? (
                  <Chip label={`Код ${ageCategory.code}`} size="small" variant="outlined" />
                ) : null}
              </Stack>
              <Stack spacing={1.5}>
                <BooleanInput
                  source={`${baseSource}.description_enabled`}
                  label="Добавить описание"
                  helperText={false}
                />
                <FormDataConsumer>
                  {({ formData }) => {
                    const isDescriptionEnabled = Boolean(
                      getAgeContent(formData)[String(ageCategory.id)]?.description_enabled,
                    );

                    return isDescriptionEnabled ? (
                      <TextInput
                        source={`${baseSource}.description_text`}
                        label="Текст описания"
                        multiline
                        minRows={4}
                        fullWidth
                      />
                    ) : null;
                  }}
                </FormDataConsumer>
                <Divider flexItem />
                <BooleanInput
                  source={`${baseSource}.audio_enabled`}
                  label="Добавить аудиогид"
                  helperText={false}
                />
                <FormDataConsumer>
                  {({ formData }) => {
                    const isAudioEnabled = Boolean(
                      getAgeContent(formData)[String(ageCategory.id)]?.audio_enabled,
                    );

                    return isAudioEnabled ? (
                      <>
                        <TextInput
                          source={`${baseSource}.audio_name`}
                          label="Название аудиогида"
                          fullWidth
                        />
                        <TextInput
                          source={`${baseSource}.audio_description`}
                          label="Описание аудиогида"
                          multiline
                          fullWidth
                        />
                        <NumberInput
                          source={`${baseSource}.audio_order`}
                          label="Порядок"
                          min={0}
                          defaultValue={0}
                        />
                        <FileInput
                          source={`${baseSource}.audio_file`}
                          label="Аудиофайл"
                          accept={{ 'audio/*': ['.mp3', '.wav', '.m4a', '.ogg'] }}
                        >
                          <AudioFilePreview />
                        </FileInput>
                      </>
                    ) : null;
                  }}
                </FormDataConsumer>
              </Stack>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}

async function createAnimalAgeContent({
  ageCategories,
  animal,
  dataProvider,
  formData,
}: {
  ageCategories: AgeCategoryRecord[];
  animal: RaRecord;
  dataProvider: ReturnType<typeof useDataProvider>;
  formData: AnimalCreateFormData;
}) {
  const animalId = animal.id;
  const kindId = formData.kind_id
    ?? (animal as { kind_id?: unknown }).kind_id
    ?? ((animal as { kind?: { id?: unknown } }).kind?.id);

  if (!animalId || !kindId) {
    return 0;
  }

  const ageCategoryById = new Map(ageCategories.map((category) => [String(category.id), category]));
  const content = getAgeContent(formData);
  let createdCount = 0;

  for (const [ageCategoryId, value] of Object.entries(content)) {
    if (!value) {
      continue;
    }

    const numericAgeCategoryId = Number(ageCategoryId);
    if (!Number.isFinite(numericAgeCategoryId)) {
      continue;
    }

    const ageCategory = ageCategoryById.get(ageCategoryId);

    if (value.description_enabled) {
      const text = trimText(value.description_text);
      if (text) {
        await dataProvider.create('descriptions', {
          data: {
            animal_id: animalId,
            kind_id: kindId,
            name: defaultRelatedName(formData.name, ageCategory, 'Описание'),
            age_category_id: numericAgeCategoryId,
            text,
          },
        });
        createdCount += 1;
      }
    }

    if (value.audio_enabled && hasUploadedFile(value.audio_file)) {
      await dataProvider.create('audio', {
        data: {
          animal_id: animalId,
          name: trimText(value.audio_name) || defaultRelatedName(formData.name, ageCategory, 'Аудиогид'),
          age_category_id: numericAgeCategoryId,
          description: trimText(value.audio_description) || undefined,
          order: value.audio_order ?? 0,
          audio_file: value.audio_file,
        },
      });
      createdCount += 1;
    }
  }

  return createdCount;
}

export function AnimalList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'name', order: 'ASC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="name" label="Имя" />
        <ReferenceField source="kind_id" reference="kinds" label="Вид" />
        <ReferenceField source="zoo_id" reference="zoo" label="Зоопарк" />
        <TextField source="description_short" label="Кратко" />
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="animal_icons" />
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
        <ImagePreviewField source="icon_filepath" label="Иконка" uploadFolder="animal_icons" size="large" />
        <DateField source="created_at" label="Создано" showTime />
      </SimpleShowLayout>
    </Show>
  );
}

export function AnimalCreate() {
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const pendingFormData = useRef<AnimalCreateFormData | null>(null);
  const { data: ageCategories = [] } = useGetList<AgeCategoryRecord>('ageCategories', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const ageCategorySnapshot = useMemo(() => ageCategories, [ageCategories]);

  const handleTransform = (data: AnimalCreateFormData) => {
    pendingFormData.current = data;
    return data;
  };

  const handleSuccess = async (animal: RaRecord) => {
    const formData = pendingFormData.current;
    pendingFormData.current = null;

    if (!formData) {
      return;
    }

    try {
      const createdCount = await createAnimalAgeContent({
        ageCategories: ageCategorySnapshot,
        animal,
        dataProvider,
        formData,
      });

      if (createdCount > 0) {
        notify(`Материалы добавлены: ${createdCount}`, {
          type: 'info',
          autoHideDuration: 10000,
        });
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Животное создано, но материалы добавить не удалось', {
        type: 'warning',
        autoHideDuration: 10000,
      });
    }
  };

  return (
    <CreateWithUndo transform={handleTransform} mutationOptions={{ onSuccess: handleSuccess }}>
      <SimpleForm validate={validateAnimalCreate as any}>
        <TextInput source="name" label="Имя" validate={required()} fullWidth />
        <KindInput required />
        <ZooInput required />
        <TextInput source="description_short" label="Краткое описание" multiline fullWidth />
        <IconUploadInput />
        <AnimalAgeContentInputs />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function AnimalEdit() {
  return (
    <Edit mutationMode="undoable">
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
