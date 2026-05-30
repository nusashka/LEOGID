import {
  Alert,
  Box,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import {
  ArrayInput,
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
  SelectInput,
  Show,
  SimpleForm,
  SimpleFormIterator,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
  useRedirect,
  useDataProvider,
  useGetList,
  useNotify,
  useRecordContext,
  useRefresh,
  useSimpleFormIteratorItem,
  type Identifier,
  type RaRecord,
} from 'react-admin';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  AudioFilePreview,
  CreateWithUndo,
  IconUploadInput,
  ImagePreviewField,
  KindInput,
  getMediaName,
  resolveUploadUrl,
  ZooInput,
} from './common';
import {
  AttachedPhotoGallery,
  PhotoGalleryInput,
  createAttachedPhotos,
} from './photos';

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <TextInput key="name" source="name" label="Имя" />,
];

const AGE_CONTENT_SOURCE = 'age_content';
const ANIMAL_CHARACTERISTICS_SOURCE = 'characteristic_values';
const ANIMAL_CHARACTERISTICS_RESOURCE = 'animalCharacteristics';
const ANIMAL_CHARACTERISTICS_CACHE_PREFIX = 'leogid.admin.animalCharacteristics.';
const ANIMAL_CHARACTERISTICS_CACHE_EVENT = 'leogid:animal-characteristics-cache';

interface AgeCategoryRecord extends RaRecord {
  code?: string | number;
  description?: string | null;
  name?: string;
}

interface AgeContentValue {
  audio_description?: string;
  audio_enabled?: boolean;
  audio_file?: unknown;
  audio_filepath?: string | null;
  audio_name?: string;
  audio_order?: number | string | null;
  description_enabled?: boolean;
  description_text?: string;
  existing_audio_id?: Identifier;
  existing_description_id?: Identifier;
}

type AgeContentById = Record<string, AgeContentValue | undefined>;

interface AnimalCharacteristicFormValue {
  age_category_id?: Identifier;
  characteristic_id?: Identifier;
  existing_id?: Identifier;
  value?: string;
}

interface AnimalCreateFormData extends RaRecord {
  age_content?: AgeContentById;
  characteristic_values?: AnimalCharacteristicFormValue[];
  gallery?: unknown;
  kind_id?: number | string;
  name?: string;
}

interface DescriptionRecord extends RaRecord {
  age_category_id?: Identifier;
  kind_id?: Identifier;
  name?: string;
  text?: string | null;
}

interface AudioRecord extends RaRecord {
  age_category_id?: Identifier;
  audio_filepath?: string | null;
  description?: string | null;
  name?: string;
  order?: number | string | null;
}

interface CharacteristicRecord extends RaRecord {
  name?: string;
  unit?: string | null;
}

interface AnimalCharacteristicRecord extends RaRecord {
  age_category_id?: Identifier;
  age_category_name?: string;
  animal_id?: Identifier;
  characteristic_id?: Identifier;
  characteristic_name?: string;
  characteristic_unit?: string | null;
  value?: string | null;
}

interface AgeMaterialGroup {
  ageCategory: AgeCategoryRecord;
  audios: AudioRecord[];
  descriptions: DescriptionRecord[];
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

function getCharacteristicRows(data: unknown): AnimalCharacteristicFormValue[] {
  if (!data || typeof data !== 'object') {
    return [];
  }

  const rows = (data as { characteristic_values?: unknown }).characteristic_values;
  return Array.isArray(rows)
    ? rows.filter((row): row is AnimalCharacteristicFormValue => Boolean(row) && typeof row === 'object')
    : [];
}

function trimText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function numericId(value: unknown): number | null {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : null;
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

function validateAnimalAgeContent(
  values: unknown,
  { requireAudioFileForExisting = true }: { requireAudioFileForExisting?: boolean } = {},
): Record<string, any> | undefined {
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

    if (
      value.audio_enabled
      && !hasUploadedFile(value.audio_file)
      && (requireAudioFileForExisting || !value.existing_audio_id)
    ) {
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

function validateAnimalCharacteristics(values: unknown): Record<string, any> | undefined {
  const rows = getCharacteristicRows(values);
  const seenRows = new Set<string>();
  const rowErrors = rows.map((row) => {
    const hasAnyValue = hasValue(row.characteristic_id)
      || Boolean(trimText(row.value));

    if (!hasAnyValue) {
      return undefined;
    }

    const fieldErrors: Record<string, string> = {};

    if (!hasValue(row.characteristic_id)) {
      fieldErrors.characteristic_id = 'Выберите характеристику';
    }
    if (!trimText(row.value)) {
      fieldErrors.value = 'Введите значение';
    }
    if (hasValue(row.characteristic_id)) {
      const key = String(row.characteristic_id);
      if (seenRows.has(key)) {
        fieldErrors.characteristic_id = 'Такая характеристика уже добавлена';
      }
      seenRows.add(key);
    }

    return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
  });

  return rowErrors.some(Boolean)
    ? { [ANIMAL_CHARACTERISTICS_SOURCE]: rowErrors }
    : undefined;
}

function validateAnimalForm(
  values: unknown,
  ageOptions?: { requireAudioFileForExisting?: boolean },
): Record<string, any> | undefined {
  const ageErrors = validateAnimalAgeContent(values, ageOptions);
  const characteristicErrors = validateAnimalCharacteristics(values);
  const errors = {
    ...(ageErrors || {}),
    ...(characteristicErrors || {}),
  };

  return Object.keys(errors).length > 0 ? errors : undefined;
}

const validateAnimalCreate = (values: unknown) => validateAnimalForm(values);
const validateAnimalEdit = (values: unknown) =>
  validateAnimalForm(values, { requireAudioFileForExisting: false });

function ExistingAudioPreview({ filepath }: { filepath: unknown }) {
  const url = resolveUploadUrl(filepath, 'audio');

  if (!url) {
    return null;
  }

  return (
    <Stack spacing={0.5} sx={{ maxWidth: 360 }}>
      <Typography color="text.secondary" variant="body2">
        Текущий аудиофайл
      </Typography>
      <Box
        component="audio"
        controls
        preload="none"
        src={url}
        sx={{ display: 'block', height: 40, width: '100%' }}
      />
      <Typography color="text.secondary" noWrap variant="caption">
        {getMediaName(filepath)}
      </Typography>
    </Stack>
  );
}

function AnimalAgeContentInputs({ mode = 'create' }: { mode?: 'create' | 'edit' }) {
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
                  label={mode === 'edit' ? 'Описание' : 'Добавить описание'}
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
                  label={mode === 'edit' ? 'Аудиогид' : 'Добавить аудиогид'}
                  helperText={false}
                />
                <FormDataConsumer>
                  {({ formData }) => {
                    const ageContent = getAgeContent(formData)[String(ageCategory.id)];
                    const isAudioEnabled = Boolean(ageContent?.audio_enabled);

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
                        {mode === 'edit' ? (
                          <ExistingAudioPreview filepath={ageContent?.audio_filepath} />
                        ) : null}
                        <FileInput
                          source={`${baseSource}.audio_file`}
                          label={mode === 'edit' ? 'Новый аудиофайл' : 'Аудиофайл'}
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

async function saveAnimalAgeContent({
  ageCategories,
  animal,
  dataProvider,
  formData,
  updateExisting = false,
}: {
  ageCategories: AgeCategoryRecord[];
  animal: RaRecord;
  dataProvider: ReturnType<typeof useDataProvider>;
  formData: AnimalCreateFormData;
  updateExisting?: boolean;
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
  let savedCount = 0;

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
        const descriptionData = {
          animal_id: animalId,
          kind_id: kindId,
          name: defaultRelatedName(formData.name, ageCategory, 'Описание'),
          age_category_id: numericAgeCategoryId,
          text,
        };
        const existingDescriptionId = numericId(value.existing_description_id);

        if (updateExisting && existingDescriptionId) {
          await dataProvider.update('descriptions', {
            id: existingDescriptionId,
            data: descriptionData,
            previousData: { id: existingDescriptionId } as RaRecord,
          });
        } else {
          await dataProvider.create('descriptions', {
            data: descriptionData,
          });
        }

        savedCount += 1;
      }
    }

    if (value.audio_enabled) {
      const hasAudioFile = hasUploadedFile(value.audio_file);
      const existingAudioId = numericId(value.existing_audio_id);

      if (updateExisting && existingAudioId) {
        await dataProvider.update('audio', {
          id: existingAudioId,
          data: {
            animal_id: animalId,
            name: trimText(value.audio_name) || defaultRelatedName(formData.name, ageCategory, 'Аудиогид'),
            age_category_id: numericAgeCategoryId,
            description: trimText(value.audio_description) || undefined,
            order: value.audio_order ?? 0,
            audio_file: hasAudioFile ? value.audio_file : undefined,
          },
          previousData: { id: existingAudioId } as RaRecord,
        });
        savedCount += 1;
      } else if (hasAudioFile) {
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
        savedCount += 1;
      }
    }
  }

  return savedCount;
}

function AnimalEditAgeContentInputs() {
  const record = useRecordContext<RaRecord>();
  const { getValues, setValue } = useFormContext<AnimalCreateFormData>();
  const [initializedAnimalId, setInitializedAnimalId] = useState<string | null>(null);
  const animalId = record?.id;
  const enabled = animalId != null;
  const {
    data: descriptions = [],
    error: descriptionsError,
    isPending: descriptionsPending,
  } = useGetList<DescriptionRecord>('descriptions', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'id', order: 'ASC' },
    filter: enabled ? { animal_id: animalId } : {},
  }, {
    enabled,
  });
  const {
    data: audios = [],
    error: audiosError,
    isPending: audiosPending,
  } = useGetList<AudioRecord>('audio', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'id', order: 'ASC' },
    filter: enabled ? { animal_id: animalId } : {},
  }, {
    enabled,
  });

  useEffect(() => {
    if (!enabled || descriptionsPending || audiosPending) {
      return;
    }

    const key = String(animalId);
    if (initializedAnimalId === key) {
      return;
    }

    const nextContent: AgeContentById = {
      ...getAgeContent(getValues()),
    };

    descriptions.forEach((description) => {
      const ageCategoryId = description.age_category_id;
      if (ageCategoryId == null) {
        return;
      }

      const contentKey = String(ageCategoryId);
      nextContent[contentKey] = {
        ...nextContent[contentKey],
        description_enabled: true,
        description_text: description.text ?? '',
        existing_description_id: description.id,
      };
    });

    audios.forEach((audio) => {
      const ageCategoryId = audio.age_category_id;
      if (ageCategoryId == null) {
        return;
      }

      const contentKey = String(ageCategoryId);
      nextContent[contentKey] = {
        ...nextContent[contentKey],
        audio_description: audio.description ?? '',
        audio_enabled: true,
        audio_filepath: audio.audio_filepath ?? null,
        audio_name: audio.name ?? '',
        audio_order: audio.order ?? 0,
        existing_audio_id: audio.id,
      };
    });

    setValue(AGE_CONTENT_SOURCE, nextContent, {
      shouldDirty: false,
      shouldTouch: false,
      shouldValidate: false,
    });
    setInitializedAnimalId(key);
  }, [
    animalId,
    audios,
    audiosPending,
    descriptions,
    descriptionsPending,
    enabled,
    getValues,
    initializedAnimalId,
    setValue,
  ]);

  if (descriptionsError || audiosError) {
    return (
      <>
        <Alert severity="warning" sx={{ my: 2 }}>
          Не удалось загрузить связанные описания или аудиогиды.
        </Alert>
        <AnimalAgeContentInputs mode="edit" />
      </>
    );
  }

  if (!enabled || descriptionsPending || audiosPending || initializedAnimalId !== String(animalId)) {
    return (
      <Box sx={{ py: 2 }}>
        <Typography color="text.secondary">Загружаем связанные описания и аудиогиды...</Typography>
      </Box>
    );
  }

  return <AnimalAgeContentInputs mode="edit" />;
}

function characteristicChoiceName(characteristic: CharacteristicRecord): string {
  return characteristic.unit
    ? `${characteristic.name || `#${characteristic.id}`} (${characteristic.unit})`
    : characteristic.name || `#${characteristic.id}`;
}

function characteristicValueText(row: AnimalCharacteristicRecord): string {
  return row.characteristic_unit ? `${row.value || ''} ${row.characteristic_unit}` : row.value || '';
}

function animalCharacteristicsCacheKey(animalId: Identifier): string {
  return `${ANIMAL_CHARACTERISTICS_CACHE_PREFIX}${animalId}`;
}

function readCachedAnimalCharacteristics(animalId: Identifier | undefined): AnimalCharacteristicRecord[] {
  if (animalId == null || typeof localStorage === 'undefined') {
    return [];
  }

  try {
    const rawValue = localStorage.getItem(animalCharacteristicsCacheKey(animalId));
    if (!rawValue) {
      return [];
    }

    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed)
      ? parsed.filter((row): row is AnimalCharacteristicRecord => Boolean(row) && typeof row === 'object')
      : [];
  } catch {
    return [];
  }
}

function writeCachedAnimalCharacteristics(animalId: Identifier, rows: AnimalCharacteristicRecord[]): void {
  if (typeof localStorage === 'undefined') {
    return;
  }

  localStorage.setItem(animalCharacteristicsCacheKey(animalId), JSON.stringify(rows));

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ANIMAL_CHARACTERISTICS_CACHE_EVENT, {
      detail: { animalId },
    }));
  }
}

function mergeAnimalCharacteristicRowsByCharacteristic(
  primaryRows: AnimalCharacteristicRecord[],
  fallbackRows: AnimalCharacteristicRecord[],
): AnimalCharacteristicRecord[] {
  const rowsByCharacteristic = new Map<string, AnimalCharacteristicRecord>();

  [...fallbackRows, ...primaryRows].forEach((row) => {
    if (!hasValue(row.characteristic_id)) {
      return;
    }

    rowsByCharacteristic.set(String(row.characteristic_id), row);
  });

  return [...rowsByCharacteristic.values()];
}

function useCachedAnimalCharacteristics(animalId: Identifier | undefined): AnimalCharacteristicRecord[] {
  const [rows, setRows] = useState<AnimalCharacteristicRecord[]>(() =>
    readCachedAnimalCharacteristics(animalId),
  );

  useEffect(() => {
    setRows(readCachedAnimalCharacteristics(animalId));

    if (animalId == null || typeof window === 'undefined') {
      return undefined;
    }

    const refreshRows = () => {
      setRows(readCachedAnimalCharacteristics(animalId));
    };
    const handleCacheChange = (event: Event) => {
      const changedAnimalId = (event as CustomEvent<{ animalId?: Identifier }>).detail?.animalId;
      if (changedAnimalId == null || String(changedAnimalId) === String(animalId)) {
        refreshRows();
      }
    };
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === animalCharacteristicsCacheKey(animalId)) {
        refreshRows();
      }
    };

    window.addEventListener(ANIMAL_CHARACTERISTICS_CACHE_EVENT, handleCacheChange);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener(ANIMAL_CHARACTERISTICS_CACHE_EVENT, handleCacheChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [animalId]);

  return rows;
}

function enrichAnimalCharacteristicRows({
  ageCategories,
  animalId,
  characteristics,
  rows,
}: {
  ageCategories: AgeCategoryRecord[];
  animalId: Identifier;
  characteristics: CharacteristicRecord[];
  rows: Array<{
    age_category_id: number;
    characteristic_id: number;
    value: string;
  }>;
}): AnimalCharacteristicRecord[] {
  const characteristicById = new Map(characteristics.map((item) => [String(item.id), item]));
  const ageCategoryById = new Map(ageCategories.map((item) => [String(item.id), item]));

  return rows.map((row) => {
    const characteristic = characteristicById.get(String(row.characteristic_id));
    const ageCategory = ageCategoryById.get(String(row.age_category_id));

    return {
      id: `${animalId}:${row.characteristic_id}:${row.age_category_id}`,
      animal_id: animalId,
      age_category_id: row.age_category_id,
      age_category_name: ageCategory?.name,
      characteristic_id: row.characteristic_id,
      characteristic_name: characteristic?.name,
      characteristic_unit: characteristic?.unit ?? null,
      value: row.value,
    };
  });
}

function collapseCharacteristicFormRows(
  rows: AnimalCharacteristicFormValue[],
): AnimalCharacteristicFormValue[] {
  const rowsByCharacteristic = new Map<string, AnimalCharacteristicFormValue>();

  rows.forEach((row) => {
    if (!hasValue(row.characteristic_id)) {
      return;
    }

    rowsByCharacteristic.set(String(row.characteristic_id), row);
  });

  return [...rowsByCharacteristic.values()];
}

function getUsedCharacteristicIds(
  rows: AnimalCharacteristicFormValue[],
  currentIndex: number,
): Set<string> {
  return new Set(
    rows
      .map((row, index) => (index === currentIndex ? undefined : row?.characteristic_id))
      .filter(hasValue)
      .map(String),
  );
}

function AnimalCharacteristicSelectInput({
  characteristics,
}: {
  characteristics: CharacteristicRecord[];
}) {
  const { index } = useSimpleFormIteratorItem();
  const watchedRows = useWatch<AnimalCreateFormData>({
    name: ANIMAL_CHARACTERISTICS_SOURCE,
  }) as AnimalCharacteristicFormValue[] | undefined;
  const rows = Array.isArray(watchedRows) ? watchedRows : [];
  const currentValue = rows[index]?.characteristic_id;
  const usedCharacteristicIds = getUsedCharacteristicIds(rows, index);
  const choices = characteristics
    .filter((characteristic) => {
      const characteristicId = String(characteristic.id);
      return (
        (hasValue(currentValue) && characteristicId === String(currentValue))
        || !usedCharacteristicIds.has(characteristicId)
      );
    })
    .map((characteristic) => ({
      id: characteristic.id,
      name: characteristicChoiceName(characteristic),
    }));

  return (
    <SelectInput
      source="characteristic_id"
      label="Характеристика"
      choices={choices}
      validate={required()}
      fullWidth
    />
  );
}

async function saveAnimalCharacteristics({
  ageCategories,
  animalId,
  characteristics,
  dataProvider,
  formData,
}: {
  ageCategories: AgeCategoryRecord[];
  animalId: Identifier;
  characteristics: CharacteristicRecord[];
  dataProvider: ReturnType<typeof useDataProvider>;
  formData: AnimalCreateFormData;
}) {
  const defaultAgeCategoryId = numericId(ageCategories[0]?.id);
  const formRows = getCharacteristicRows(formData).filter((row) =>
    hasValue(row.characteristic_id) || Boolean(trimText(row.value)),
  );
  const usedCharacteristicIds = new Set<string>();

  for (const row of formRows) {
    if (!hasValue(row.characteristic_id)) {
      continue;
    }

    const characteristicId = String(row.characteristic_id);
    if (usedCharacteristicIds.has(characteristicId)) {
      throw new Error('Каждую характеристику можно добавить только один раз');
    }
    usedCharacteristicIds.add(characteristicId);
  }

  const rows = formRows
    .map((row) => ({
      age_category_id: numericId(row.age_category_id) ?? defaultAgeCategoryId,
      characteristic_id: numericId(row.characteristic_id),
      value: trimText(row.value),
    }))
    .filter((row): row is { age_category_id: number; characteristic_id: number; value: string } =>
      Boolean(row.age_category_id && row.characteristic_id && row.value),
    );

  if (formRows.length > 0 && !defaultAgeCategoryId && rows.length === 0) {
    throw new Error('Создайте хотя бы одну возрастную категорию перед добавлением характеристик');
  }

  const enrichedRows = enrichAnimalCharacteristicRows({
    ageCategories,
    animalId,
    characteristics,
    rows,
  });

  for (const row of rows) {
    await dataProvider.create(ANIMAL_CHARACTERISTICS_RESOURCE, {
      data: {
        animal_id: animalId,
        age_category_id: row.age_category_id,
        characteristic_id: row.characteristic_id,
        value: row.value,
      },
    });
  }

  writeCachedAnimalCharacteristics(
    animalId,
    mergeAnimalCharacteristicRowsByCharacteristic(
      enrichedRows,
      readCachedAnimalCharacteristics(animalId),
    ),
  );

  return rows.length;
}

function AnimalCharacteristicsInput({ mode = 'create' }: { mode?: 'create' | 'edit' }) {
  const record = useRecordContext<RaRecord>();
  const animalId = record?.id;
  const { setValue } = useFormContext<AnimalCreateFormData>();
  const [initializedAnimalId, setInitializedAnimalId] = useState<string | null>(mode === 'create' ? 'new' : null);
  const {
    data: characteristics = [],
    error: characteristicsError,
    isPending: characteristicsPending,
  } = useGetList<CharacteristicRecord>('characteristics', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'name', order: 'ASC' },
    filter: {},
  });
  const {
    data: ageCategories = [],
    error: ageCategoriesError,
    isPending: ageCategoriesPending,
  } = useGetList<AgeCategoryRecord>('ageCategories', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const {
    data: existingValues = [],
    error: existingValuesError,
    isPending: existingValuesPending,
  } = useGetList<AnimalCharacteristicRecord>(ANIMAL_CHARACTERISTICS_RESOURCE, {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'id', order: 'ASC' },
    filter: animalId == null ? {} : { animal_id: animalId },
  }, {
    enabled: mode === 'edit' && animalId != null,
  });

  useEffect(() => {
    if (mode !== 'edit' || animalId == null || existingValuesPending) {
      return;
    }

    const key = String(animalId);
    if (initializedAnimalId === key) {
      return;
    }

    const cachedValues = readCachedAnimalCharacteristics(animalId);
    const initialValues = mergeAnimalCharacteristicRowsByCharacteristic(existingValues, cachedValues);

    setValue(
      ANIMAL_CHARACTERISTICS_SOURCE,
      collapseCharacteristicFormRows(
        initialValues.map((value) => ({
          age_category_id: value.age_category_id,
          characteristic_id: value.characteristic_id,
          existing_id: value.id,
          value: value.value || '',
        })),
      ),
      {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      },
    );
    setInitializedAnimalId(key);
  }, [animalId, existingValues, existingValuesPending, initializedAnimalId, mode, setValue]);

  if (characteristicsError || ageCategoriesError) {
    return (
      <Alert severity="warning" sx={{ my: 2 }}>
        Не удалось загрузить характеристики животного.
      </Alert>
    );
  }

  if (
    characteristicsPending
    || ageCategoriesPending
    || (mode === 'edit' && (existingValuesPending || initializedAnimalId !== String(animalId)))
  ) {
    return (
      <Box sx={{ py: 2 }}>
        <Typography color="text.secondary">Загружаем характеристики...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 2, width: '100%' }}>
      <Divider sx={{ mb: 2 }} />
      <Stack spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h6">Характеристики</Typography>
        <Typography color="text.secondary" variant="body2">
          Добавьте значения из существующего справочника характеристик.
        </Typography>
      </Stack>
      {existingValuesError ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Не удалось загрузить ранее добавленные характеристики. Новые значения можно добавить ниже.
        </Alert>
      ) : null}
      {!characteristics.length ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          В справочнике пока нет характеристик.
        </Alert>
      ) : null}
      {!ageCategories.length ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          Возрастные категории пока не созданы. Они нужны системе для сохранения характеристик.
        </Alert>
      ) : null}
      <ArrayInput source={ANIMAL_CHARACTERISTICS_SOURCE} label={false}>
        <SimpleFormIterator disableReordering>
          <AnimalCharacteristicSelectInput characteristics={characteristics} />
          <TextInput source="value" label="Значение" validate={required()} fullWidth />
        </SimpleFormIterator>
      </ArrayInput>
    </Box>
  );
}

function AnimalCharacteristicsShowPanel() {
  const record = useRecordContext<RaRecord>();
  const animalId = record?.id;
  const cachedValues = useCachedAnimalCharacteristics(animalId);
  const {
    data: characteristics = [],
  } = useGetList<CharacteristicRecord>('characteristics', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'name', order: 'ASC' },
    filter: {},
  });
  const {
    data: values = [],
    error,
    isPending,
  } = useGetList<AnimalCharacteristicRecord>(ANIMAL_CHARACTERISTICS_RESOURCE, {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'id', order: 'ASC' },
    filter: animalId == null ? {} : { animal_id: animalId },
  }, {
    enabled: animalId != null,
  });

  if (animalId == null) {
    return null;
  }

  if (isPending) {
    return (
      <Box sx={{ py: 2 }}>
        <Typography color="text.secondary">Загружаем характеристики...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ mt: 2, width: '100%' }}>
        <Divider sx={{ mb: 2 }} />
        <Typography variant="h6" sx={{ mb: 2 }}>
          Характеристики
        </Typography>
        <Alert severity="warning" sx={{ my: 2 }}>
          Не удалось загрузить характеристики с сервера. Показаны сохранённые в админке значения.
        </Alert>
        <AnimalCharacteristicsList
          characteristics={characteristics}
          values={cachedValues}
        />
      </Box>
    );
  }

  const displayValues = mergeAnimalCharacteristicRowsByCharacteristic(values, cachedValues);

  return (
    <Box sx={{ mt: 2, width: '100%' }}>
      <Divider sx={{ mb: 2 }} />
      <Typography variant="h6" sx={{ mb: 2 }}>
        Характеристики
      </Typography>
      <AnimalCharacteristicsList
        characteristics={characteristics}
        values={displayValues}
      />
    </Box>
  );
}

function AnimalCharacteristicsList({
  characteristics,
  values,
}: {
  characteristics: CharacteristicRecord[];
  values: AnimalCharacteristicRecord[];
}) {
  const characteristicById = new Map(characteristics.map((item) => [String(item.id), item]));

  if (!values.length) {
    return (
      <Typography color="text.secondary" variant="body2">
        Характеристики не заполнены.
      </Typography>
    );
  }

  return (
    <Stack spacing={1}>
      {values.map((value) => {
        const characteristic = value.characteristic_id == null
          ? undefined
          : characteristicById.get(String(value.characteristic_id));
        const enrichedValue = {
          ...value,
          characteristic_name: value.characteristic_name || characteristic?.name,
          characteristic_unit: value.characteristic_unit ?? characteristic?.unit ?? null,
        };

        return (
          <Box
            key={`${enrichedValue.characteristic_id}:${enrichedValue.age_category_id}:${enrichedValue.id}`}
            sx={(theme) => ({
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 1,
              p: 1.5,
            })}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ justifyContent: 'space-between' }}
            >
              <Box>
                <Typography variant="subtitle2">
                  {enrichedValue.characteristic_name || `Характеристика #${enrichedValue.characteristic_id}`}
                </Typography>
              </Box>
              <Typography variant="body1">{characteristicValueText(enrichedValue)}</Typography>
            </Stack>
          </Box>
        );
      })}
    </Stack>
  );
}

function sortAgeCategories(ageCategories: AgeCategoryRecord[]): AgeCategoryRecord[] {
  return [...ageCategories].sort((left, right) =>
    String(left.code ?? left.id).localeCompare(String(right.code ?? right.id), 'ru', { numeric: true }),
  );
}

function groupAgeMaterials({
  ageCategories,
  audios,
  descriptions,
}: {
  ageCategories: AgeCategoryRecord[];
  audios: AudioRecord[];
  descriptions: DescriptionRecord[];
}): AgeMaterialGroup[] {
  const categoryById = new Map(ageCategories.map((category) => [String(category.id), category]));
  const categoryIds = new Set([
    ...ageCategories.map((category) => String(category.id)),
    ...descriptions
      .map((description) => description.age_category_id)
      .filter((ageCategoryId) => ageCategoryId != null)
      .map(String),
    ...audios
      .map((audio) => audio.age_category_id)
      .filter((ageCategoryId) => ageCategoryId != null)
      .map(String),
  ]);

  return [...categoryIds].map((ageCategoryId) => {
    const ageCategory = categoryById.get(ageCategoryId) || ({
      id: ageCategoryId,
      name: `Возраст #${ageCategoryId}`,
    } as AgeCategoryRecord);

    return {
      ageCategory,
      audios: audios.filter((audio) => String(audio.age_category_id) === ageCategoryId),
      descriptions: descriptions.filter((description) => String(description.age_category_id) === ageCategoryId),
    };
  }).sort((left, right) =>
    String(left.ageCategory.code ?? left.ageCategory.id)
      .localeCompare(String(right.ageCategory.code ?? right.ageCategory.id), 'ru', { numeric: true }),
  );
}

function AnimalAgeMaterialsShowPanel() {
  const record = useRecordContext<RaRecord>();
  const animalId = record?.id;
  const enabled = animalId != null;
  const {
    data: ageCategories = [],
    error: ageCategoriesError,
    isPending: ageCategoriesPending,
  } = useGetList<AgeCategoryRecord>('ageCategories', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const {
    data: descriptions = [],
    error: descriptionsError,
    isPending: descriptionsPending,
  } = useGetList<DescriptionRecord>('descriptions', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'id', order: 'ASC' },
    filter: enabled ? { animal_id: animalId } : {},
  }, {
    enabled,
  });
  const {
    data: audios = [],
    error: audiosError,
    isPending: audiosPending,
  } = useGetList<AudioRecord>('audio', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'order', order: 'ASC' },
    filter: enabled ? { animal_id: animalId } : {},
  }, {
    enabled,
  });

  if (!enabled) {
    return null;
  }

  if (ageCategoriesPending || descriptionsPending || audiosPending) {
    return (
      <Box sx={{ py: 2 }}>
        <Typography color="text.secondary">Загружаем материалы по возрастам...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 2, width: '100%' }}>
      <Divider sx={{ mb: 2 }} />
      <Typography variant="h6" sx={{ mb: 2 }}>
        Материалы по возрастам
      </Typography>
      {ageCategoriesError || descriptionsError || audiosError ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Не удалось загрузить часть описаний или аудиогидов.
        </Alert>
      ) : null}
      <Stack spacing={2}>
        {groupAgeMaterials({
          ageCategories: sortAgeCategories(ageCategories),
          audios,
          descriptions,
        }).map(({ ageCategory, audios: ageAudios, descriptions: ageDescriptions }) => (
          <Box
            key={ageCategory.id}
            sx={(theme) => ({
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 1,
              p: 1.5,
            })}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle1">
                {ageCategory.name || `Возраст #${ageCategory.id}`}
              </Typography>
              {ageCategory.code != null ? (
                <Chip label={`Код ${ageCategory.code}`} size="small" variant="outlined" />
              ) : null}
            </Stack>
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                  Описания
                </Typography>
                {ageDescriptions.length ? (
                  <Stack spacing={1}>
                    {ageDescriptions.map((description) => (
                      <Box key={description.id}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {description.name || `Описание #${description.id}`}
                        </Typography>
                        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }} variant="body2">
                          {description.text}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary" variant="body2">
                    Нет описания.
                  </Typography>
                )}
              </Box>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
                  Аудиогиды
                </Typography>
                {ageAudios.length ? (
                  <Stack spacing={1}>
                    {ageAudios.map((audio) => (
                      <Box key={audio.id}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {audio.name || `Аудиогид #${audio.id}`}
                        </Typography>
                        {audio.description ? (
                          <Typography color="text.secondary" variant="body2">
                            {audio.description}
                          </Typography>
                        ) : null}
                        <ExistingAudioPreview filepath={audio.audio_filepath} />
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Typography color="text.secondary" variant="body2">
                    Нет аудиогида.
                  </Typography>
                )}
              </Box>
            </Stack>
          </Box>
        ))}
      </Stack>
    </Box>
  );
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
        <AttachedPhotoGallery contentType="animal" />
        <AnimalCharacteristicsShowPanel />
        <AnimalAgeMaterialsShowPanel />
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
  const { data: characteristics = [] } = useGetList<CharacteristicRecord>('characteristics', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'name', order: 'ASC' },
    filter: {},
  });
  const ageCategorySnapshot = useMemo(() => ageCategories, [ageCategories]);
  const characteristicSnapshot = useMemo(() => characteristics, [characteristics]);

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
      const createdCount = await saveAnimalAgeContent({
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

    if (animal.id) {
      try {
        const savedCharacteristicCount = await saveAnimalCharacteristics({
          ageCategories: ageCategorySnapshot,
          animalId: animal.id,
          characteristics: characteristicSnapshot,
          dataProvider,
          formData,
        });

        if (savedCharacteristicCount > 0) {
          notify(`Характеристики добавлены: ${savedCharacteristicCount}`, {
            type: 'info',
            autoHideDuration: 10000,
          });
        }
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Животное создано, но характеристики добавить не удалось', {
          type: 'warning',
          autoHideDuration: 10000,
        });
      }
    }

    if (animal.id && formData.gallery) {
      try {
        const createdPhotoCount = await createAttachedPhotos({
          contentType: 'animal',
          dataProvider,
          files: formData.gallery,
          objectId: animal.id,
        });

        if (createdPhotoCount > 0) {
          notify(`Фото добавлены: ${createdPhotoCount}`, {
            type: 'info',
            autoHideDuration: 10000,
          });
        }
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Животное создано, но фото добавить не удалось', {
          type: 'warning',
          autoHideDuration: 10000,
        });
      }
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
        <PhotoGalleryInput />
        <AnimalAgeContentInputs />
        <AnimalCharacteristicsInput />
      </SimpleForm>
    </CreateWithUndo>
  );
}

export function AnimalEdit() {
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const redirect = useRedirect();
  const refresh = useRefresh();
  const pendingFormData = useRef<AnimalCreateFormData | null>(null);
  const { data: ageCategories = [] } = useGetList<AgeCategoryRecord>('ageCategories', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const { data: characteristics = [] } = useGetList<CharacteristicRecord>('characteristics', {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: 'name', order: 'ASC' },
    filter: {},
  });
  const ageCategorySnapshot = useMemo(() => ageCategories, [ageCategories]);
  const characteristicSnapshot = useMemo(() => characteristics, [characteristics]);

  const handleTransform = (data: AnimalCreateFormData) => {
    pendingFormData.current = data;
    return data;
  };

  const handleSuccess = async (animal: RaRecord) => {
    const formData = pendingFormData.current;
    pendingFormData.current = null;

    if (formData) {
      try {
        const savedCount = await saveAnimalAgeContent({
          ageCategories: ageCategorySnapshot,
          animal,
          dataProvider,
          formData,
          updateExisting: true,
        });

        if (savedCount > 0) {
          notify(`Материалы сохранены: ${savedCount}`, {
            type: 'info',
            autoHideDuration: 10000,
          });
        }
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Животное обновлено, но материалы сохранить не удалось', {
          type: 'warning',
          autoHideDuration: 10000,
        });
      }

      if (animal.id) {
        try {
          const savedCharacteristicCount = await saveAnimalCharacteristics({
            ageCategories: ageCategorySnapshot,
            animalId: animal.id,
            characteristics: characteristicSnapshot,
            dataProvider,
            formData,
          });

          if (savedCharacteristicCount > 0) {
            notify(`Характеристики сохранены: ${savedCharacteristicCount}`, {
              type: 'info',
              autoHideDuration: 10000,
            });
          }
        } catch (error) {
          notify(error instanceof Error ? error.message : 'Животное обновлено, но характеристики сохранить не удалось', {
            type: 'warning',
            autoHideDuration: 10000,
          });
        }
      }
    }

    notify('Животное обновлено', {
      type: 'info',
      autoHideDuration: 10000,
    });
    redirect('list', 'animals');
    refresh();
  };

  return (
    <Edit
      mutationMode="pessimistic"
      transform={handleTransform}
      mutationOptions={{ onSuccess: handleSuccess }}
    >
      <SimpleForm validate={validateAnimalEdit as any}>
        <TextInput source="name" label="Имя" validate={required()} fullWidth />
        <KindInput required />
        <ZooInput required />
        <TextInput source="description_short" label="Краткое описание" multiline fullWidth />
        <IconUploadInput />
        <AttachedPhotoGallery contentType="animal" />
        <AnimalEditAgeContentInputs />
        <AnimalCharacteristicsInput mode="edit" />
      </SimpleForm>
    </Edit>
  );
}
