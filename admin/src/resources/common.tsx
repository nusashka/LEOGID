import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import ImageIcon from '@mui/icons-material/Image';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Link as MuiLink,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  AutocompleteInput,
  BooleanInput,
  Create,
  CreateBase,
  FileInput,
  FileField,
  FormDataConsumer,
  NumberInput,
  ReferenceInput,
  SaveButton,
  SelectInput,
  SimpleForm,
  TextInput,
  Toolbar,
  required,
  type RaRecord,
  type Validator,
  useCloseNotification,
  useCreateSuggestionContext,
  useDataProvider,
  useGetList,
  useRecordContext,
  useNotify,
  useRedirect,
  useRefresh,
  useResourceContext,
  useResourceDefinition,
  useInput,
} from 'react-admin';
import { CoordinateMapInput } from '../components/CoordinateMapInput';
import { API_URL } from '../config';

type MediaPreviewSize = 'compact' | 'regular' | 'large';

interface ImagePreviewFieldProps {
  source: string;
  label?: string;
  uploadFolder?: string;
  size?: MediaPreviewSize;
  fullScreenPreview?: boolean;
}

interface AudioPreviewFieldProps {
  source: string;
  label?: string;
  uploadFolder?: string;
}

interface FilePreviewProps {
  source?: string;
  title?: string;
}

function stopMediaEvent(event: MouseEvent<HTMLElement>) {
  event.stopPropagation();
}

function readRecordValue(record: RaRecord | undefined, source: string): unknown {
  if (!record) {
    return undefined;
  }

  return source.split('.').reduce<unknown>((value, key) => {
    if (!value || typeof value !== 'object') {
      return undefined;
    }

    return (value as Record<string, unknown>)[key];
  }, record);
}

function stringifyMediaValue(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }

  if (typeof value === 'number') {
    return String(value);
  }

  return '';
}

function encodeAssetPath(path: string): string {
  return path
    .split('/')
    .map((part) => encodeURIComponent(part))
    .join('/');
}

function withApiPrefix(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const encodedPath = encodeAssetPath(normalizedPath);
  const apiBase = API_URL.replace(/\/+$/, '');

  if (!apiBase || apiBase === '/') {
    return encodedPath;
  }

  if (!/^https?:\/\//i.test(apiBase) && (encodedPath === apiBase || encodedPath.startsWith(`${apiBase}/`))) {
    return encodedPath;
  }

  return `${apiBase}${encodedPath}`;
}

export function resolveUploadUrl(value: unknown, uploadFolder?: string): string | null {
  const rawValue = stringifyMediaValue(value);

  if (!rawValue) {
    return null;
  }

  if (/^https?:\/\//i.test(rawValue) || rawValue.startsWith('blob:') || rawValue.startsWith('data:')) {
    return rawValue;
  }

  const normalizedPath = rawValue.replace(/^\/+/, '');

  if (!normalizedPath) {
    return null;
  }

  const relativeApiBase = /^https?:\/\//i.test(API_URL)
    ? ''
    : API_URL.replace(/^\/+|\/+$/g, '');

  if (relativeApiBase && normalizedPath.startsWith(`${relativeApiBase}/uploads/`)) {
    return withApiPrefix(`/${normalizedPath}`);
  }

  if (normalizedPath.startsWith('uploads/')) {
    return withApiPrefix(`/${normalizedPath}`);
  }

  if (uploadFolder && normalizedPath.startsWith(`${uploadFolder}/`)) {
    return withApiPrefix(`/uploads/${normalizedPath}`);
  }

  if (uploadFolder) {
    return withApiPrefix(`/uploads/${uploadFolder}/${normalizedPath}`);
  }

  return withApiPrefix(`/uploads/${normalizedPath}`);
}

export function getMediaName(value: unknown): string {
  const rawValue = stringifyMediaValue(value);

  if (!rawValue) {
    return 'Файл';
  }

  const pathname = rawValue.split('?')[0].split('#')[0];
  return pathname.split('/').filter(Boolean).at(-1) || rawValue;
}

function mediaSizeSx(size: MediaPreviewSize) {
  switch (size) {
    case 'large':
      return { width: 360, height: 240 };
    case 'regular':
      return { width: 180, height: 120 };
    default:
      return { width: 88, height: 64 };
  }
}

export function ImagePreviewField({
  fullScreenPreview = false,
  source,
  uploadFolder,
  size = 'compact',
}: ImagePreviewFieldProps) {
  const record = useRecordContext<RaRecord>();
  const value = readRecordValue(record, source);
  const url = resolveUploadUrl(value, uploadFolder);
  const [open, setOpen] = useState(false);
  const mediaName = getMediaName(value);
  const previewSx = mediaSizeSx(size);

  if (!url) {
    return (
      <Typography color="text.secondary" variant="body2">
        Нет файла
      </Typography>
    );
  }

  return (
    <Box onClick={stopMediaEvent} sx={{ maxWidth: size === 'large' ? 420 : 240 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Tooltip title="Просмотреть изображение">
          <Box
            aria-label="Просмотреть изображение"
            component="button"
            onClick={() => setOpen(true)}
            sx={(theme) => ({
              ...previewSx,
              alignItems: 'center',
              backgroundColor: theme.palette.action.hover,
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: 1,
              color: theme.palette.text.secondary,
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'center',
              overflow: 'hidden',
              p: 0,
            })}
            type="button"
          >
            <Box
              alt={mediaName}
              component="img"
              src={url}
              sx={{
                display: 'block',
                height: '100%',
                objectFit: 'cover',
                width: '100%',
              }}
            />
          </Box>
        </Tooltip>
        <Tooltip title="Открыть файл">
          <IconButton
            aria-label="Открыть файл"
            component="a"
            href={url}
            onClick={stopMediaEvent}
            rel="noreferrer"
            size="small"
            target="_blank"
          >
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      {size !== 'compact' ? (
        <Typography color="text.secondary" noWrap sx={{ mt: 0.5 }} variant="caption">
          {mediaName}
        </Typography>
      ) : null}
      <Dialog
        fullScreen={fullScreenPreview}
        fullWidth={!fullScreenPreview}
        maxWidth={fullScreenPreview ? false : 'md'}
        onClose={() => setOpen(false)}
        open={open}
      >
        <DialogTitle>{mediaName}</DialogTitle>
        <DialogContent
          sx={fullScreenPreview
            ? {
              alignItems: 'center',
              bgcolor: 'common.black',
              display: 'flex',
              justifyContent: 'center',
              p: 0,
            }
            : undefined}
        >
          <Box
            alt={mediaName}
            component="img"
            src={url}
            sx={{
              display: 'block',
              maxHeight: fullScreenPreview ? 'calc(100vh - 128px)' : '70vh',
              maxWidth: '100%',
              objectFit: 'contain',
              width: fullScreenPreview ? 'auto' : '100%',
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button component="a" href={url} rel="noreferrer" target="_blank">
            Открыть
          </Button>
          <Button onClick={() => setOpen(false)}>Закрыть</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export function AudioPreviewField({
  source,
  uploadFolder = 'audio',
}: AudioPreviewFieldProps) {
  const record = useRecordContext<RaRecord>();
  const value = readRecordValue(record, source);
  const url = resolveUploadUrl(value, uploadFolder);
  const mediaName = getMediaName(value);

  if (!url) {
    return (
      <Typography color="text.secondary" variant="body2">
        Нет файла
      </Typography>
    );
  }

  return (
    <Stack onClick={stopMediaEvent} spacing={0.5} sx={{ maxWidth: 360, minWidth: 260 }}>
      <Box
        component="audio"
        controls
        preload="none"
        src={url}
        sx={{ display: 'block', height: 40, width: '100%' }}
      />
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
        <Typography color="text.secondary" noWrap variant="caption">
          {mediaName}
        </Typography>
        <Tooltip title="Открыть файл">
          <IconButton
            aria-label="Открыть файл"
            component="a"
            href={url}
            onClick={stopMediaEvent}
            rel="noreferrer"
            size="small"
            target="_blank"
          >
            <OpenInNewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </Stack>
  );
}

export function ImageFilePreview({ source = 'src', title = 'title' }: FilePreviewProps) {
  const record = useRecordContext<RaRecord>();
  const src = stringifyMediaValue(readRecordValue(record, source));

  return (
    <Stack spacing={1}>
      {src ? (
        <Box
          alt={getMediaName(readRecordValue(record, title))}
          component="img"
          src={src}
          sx={{
            borderRadius: 1,
            display: 'block',
            height: 120,
            objectFit: 'cover',
            width: 180,
          }}
        />
      ) : (
        <ImageIcon color="disabled" />
      )}
      <FileField source={source} title={title} />
    </Stack>
  );
}

export function AudioFilePreview({ source = 'src', title = 'title' }: FilePreviewProps) {
  const record = useRecordContext<RaRecord>();
  const src = stringifyMediaValue(readRecordValue(record, source));

  return (
    <Stack spacing={1} sx={{ maxWidth: 360 }}>
      {src ? (
        <Box
          component="audio"
          controls
          preload="none"
          src={src}
          sx={{ display: 'block', height: 40, width: '100%' }}
        />
      ) : null}
      <FileField source={source} title={title} />
    </Stack>
  );
}

interface JsonTextInputProps {
  source: string;
  label: string;
  validate?: Validator | Validator[];
}

function validateJsonText(value: unknown) {
  if (value == null || value === '') {
    return undefined;
  }

  if (typeof value !== 'string') {
    return undefined;
  }

  try {
    JSON.parse(value);
    return undefined;
  } catch {
    return 'Введите корректный JSON';
  }
}

export function JsonTextInput(props: JsonTextInputProps) {
  const validators = props.validate
    ? Array.isArray(props.validate)
      ? [validateJsonText, ...props.validate]
      : [validateJsonText, props.validate]
    : validateJsonText;

  return (
    <TextInput
      {...props}
      validate={validators}
      multiline
      minRows={4}
      fullWidth
      format={(value) => {
        if (value == null || value === '') {
          return '';
        }
        return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
      }}
      parse={(value) => value}
    />
  );
}

interface ContactInfoInputProps {
  source: string;
  label: string;
  validate?: Validator | Validator[];
  disabled?: boolean;
  readOnly?: boolean;
}

type ContactInfoRecord = Record<string, unknown>;
type ContactFieldKey = 'email' | 'site' | 'vk' | 'telegram' | 'instagram' | 'whatsapp';
type ContactCommonValues = Record<ContactFieldKey, string>;

interface ContactExtraRow {
  id: string;
  key: string;
  value: string;
}

interface ContactDisplayEntry {
  key: string;
  label: string;
  value: string;
}

const contactFields: Array<{
  key: ContactFieldKey;
  label: string;
  placeholder?: string;
  type?: string;
}> = [
  { key: 'email', label: 'Email', placeholder: 'info@example.com', type: 'email' },
  { key: 'site', label: 'Сайт', placeholder: 'https://example.ru' },
  { key: 'vk', label: 'VK', placeholder: 'https://vk.com/...' },
  { key: 'telegram', label: 'Telegram', placeholder: '@username или ссылка' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/...' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: '+7...' },
];

const contactFieldKeys = new Set(contactFields.map((field) => field.key));
let contactRowCounter = 0;

function createEmptyContactValues(): ContactCommonValues {
  return contactFields.reduce<ContactCommonValues>((acc, field) => {
    acc[field.key] = '';
    return acc;
  }, {} as ContactCommonValues);
}

function createContactExtraRow(key = '', value = ''): ContactExtraRow {
  contactRowCounter += 1;
  return {
    id: `contact-extra-${contactRowCounter}`,
    key,
    value,
  };
}

function normalizeContactInfo(value: unknown): ContactInfoRecord | null {
  if (value == null || value === '') {
    return null;
  }

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return normalizeContactInfo(parsed);
    } catch {
      return null;
    }
  }

  if (Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  return value as ContactInfoRecord;
}

function contactValueToText(value: unknown): string {
  if (value == null) {
    return '';
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function parseContactValue(value: string): unknown {
  const trimmed = value.trim();

  if (!trimmed) {
    return undefined;
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

function hydrateContactInfo(value: unknown): {
  commonValues: ContactCommonValues;
  extraRows: ContactExtraRow[];
} {
  const contactInfo = normalizeContactInfo(value);
  const commonValues = createEmptyContactValues();
  const extraRows: ContactExtraRow[] = [];

  if (!contactInfo) {
    return { commonValues, extraRows };
  }

  Object.entries(contactInfo).forEach(([key, fieldValue]) => {
    if (contactFieldKeys.has(key as ContactFieldKey)) {
      commonValues[key as ContactFieldKey] = contactValueToText(fieldValue);
      return;
    }

    extraRows.push(createContactExtraRow(key, contactValueToText(fieldValue)));
  });

  return { commonValues, extraRows };
}

function buildContactInfo(
  commonValues: ContactCommonValues,
  extraRows: ContactExtraRow[],
): ContactInfoRecord | null {
  const contactInfo: ContactInfoRecord = {};

  contactFields.forEach(({ key }) => {
    const value = commonValues[key].trim();

    if (value) {
      contactInfo[key] = value;
    }
  });

  extraRows.forEach((row) => {
    const key = row.key.trim();
    const value = parseContactValue(row.value);

    if (key && value !== undefined) {
      contactInfo[key] = value;
    }
  });

  return Object.keys(contactInfo).length > 0 ? contactInfo : null;
}

function serializeContactInfoValue(value: unknown): string {
  const normalized = normalizeContactInfo(value);

  if (!normalized) {
    return 'null';
  }

  try {
    return JSON.stringify(normalized);
  } catch {
    return String(value);
  }
}

function getContactFieldLabel(key: string): string {
  return contactFields.find((field) => field.key === key)?.label ?? key;
}

function getContactDisplayEntries(contactInfo: ContactInfoRecord | null): ContactDisplayEntry[] {
  if (!contactInfo) {
    return [];
  }

  const entries: ContactDisplayEntry[] = [];

  contactFields.forEach(({ key, label }) => {
    const value = contactValueToText(contactInfo[key]).trim();

    if (value) {
      entries.push({ key, label, value });
    }
  });

  Object.entries(contactInfo).forEach(([key, value]) => {
    if (contactFieldKeys.has(key as ContactFieldKey)) {
      return;
    }

    const text = contactValueToText(value).trim();

    if (text) {
      entries.push({ key, label: getContactFieldLabel(key), value: text });
    }
  });

  return entries;
}

function isLikelyUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function getContactHref(key: string, value: string): string | undefined {
  const trimmed = value.trim();

  if (!trimmed || /\s/.test(trimmed)) {
    return undefined;
  }

  if (key === 'email' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
    return `mailto:${trimmed}`;
  }

  if (isLikelyUrl(trimmed)) {
    return trimmed;
  }

  if (key === 'telegram' && trimmed.startsWith('@') && trimmed.length > 1) {
    return `https://t.me/${trimmed.slice(1)}`;
  }

  if (key === 'whatsapp') {
    const digits = trimmed.replace(/\D/g, '');

    if (digits.length >= 10) {
      return `https://wa.me/${digits}`;
    }
  }

  return undefined;
}

function ContactValue({ entry }: { entry: ContactDisplayEntry }) {
  const href = getContactHref(entry.key, entry.value);

  if (href) {
    return (
      <MuiLink href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
        {entry.value}
      </MuiLink>
    );
  }

  return <>{entry.value}</>;
}

interface ContactInfoFieldProps {
  source: string;
  label?: string;
}

export function ContactInfoField({ source }: ContactInfoFieldProps) {
  const record = useRecordContext<Record<string, unknown>>();
  const contactInfo = normalizeContactInfo(record?.[source]);
  const entries = getContactDisplayEntries(contactInfo);

  if (entries.length === 0) {
    return <Typography color="text.secondary">Не заполнены</Typography>;
  }

  return (
    <Box
      component="dl"
      sx={{
        m: 0,
      }}
    >
      {entries.map((entry) => (
        <Box
          key={entry.key}
          component="div"
          sx={{
            display: 'grid',
            columnGap: 1.5,
            gridTemplateColumns: {
              xs: '1fr',
              sm: '100px minmax(0, 1fr)',
            },
            mb: 0.75,
            rowGap: 0.25,
          }}
        >
          <Typography component="dt" color="text.secondary" variant="body2">
            {entry.label}
          </Typography>
          <Typography
            component="dd"
            variant="body2"
            sx={{
              m: 0,
              overflowWrap: 'anywhere',
              whiteSpace: entry.value.includes('\n') ? 'pre-wrap' : 'normal',
            }}
          >
            <ContactValue entry={entry} />
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function ContactInfoInput({
  source,
  label,
  validate,
  disabled,
  readOnly,
}: ContactInfoInputProps) {
  const {
    id,
    field,
    fieldState,
    isRequired,
  } = useInput<ContactInfoRecord | null>({
    source,
    validate,
    disabled,
    readOnly,
  });
  const initialState = hydrateContactInfo(field.value);
  const [commonValues, setCommonValues] = useState<ContactCommonValues>(initialState.commonValues);
  const [extraRows, setExtraRows] = useState<ContactExtraRow[]>(initialState.extraRows);
  const lastEmittedValueRef = useRef<string | undefined>(undefined);
  const serializedValue = serializeContactInfoValue(field.value);
  const disabledOrReadOnly = disabled || readOnly;
  const previewValue = useMemo(
    () => buildContactInfo(commonValues, extraRows),
    [commonValues, extraRows],
  );

  useEffect(() => {
    if (serializedValue === lastEmittedValueRef.current) {
      return;
    }

    const hydrated = hydrateContactInfo(field.value);
    setCommonValues(hydrated.commonValues);
    setExtraRows(hydrated.extraRows);
    lastEmittedValueRef.current = serializedValue;
  }, [serializedValue]);

  const emitChange = (nextCommonValues: ContactCommonValues, nextExtraRows: ContactExtraRow[]) => {
    const nextValue = buildContactInfo(nextCommonValues, nextExtraRows) ?? {};
    lastEmittedValueRef.current = serializeContactInfoValue(nextValue);
    field.onChange(nextValue);
  };

  const handleCommonChange = (key: ContactFieldKey, value: string) => {
    const nextCommonValues = {
      ...commonValues,
      [key]: value,
    };

    setCommonValues(nextCommonValues);
    emitChange(nextCommonValues, extraRows);
  };

  const handleExtraChange = (idToUpdate: string, patch: Partial<ContactExtraRow>) => {
    const nextExtraRows = extraRows.map((row) => (
      row.id === idToUpdate
        ? { ...row, ...patch }
        : row
    ));

    setExtraRows(nextExtraRows);
    emitChange(commonValues, nextExtraRows);
  };

  const handleAddExtraRow = () => {
    setExtraRows((rows) => [...rows, createContactExtraRow()]);
  };

  const handleRemoveExtraRow = (idToRemove: string) => {
    const nextExtraRows = extraRows.filter((row) => row.id !== idToRemove);
    setExtraRows(nextExtraRows);
    emitChange(commonValues, nextExtraRows);
  };

  return (
    <Box sx={{ width: '100%', my: 1 }}>
      <Stack spacing={1.5}>
        <Typography
          component="div"
          color={fieldState.invalid ? 'error' : 'text.secondary'}
          variant="subtitle2"
        >
          {label}
          {isRequired ? ' *' : ''}
        </Typography>

        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: '1fr',
              md: 'repeat(2, minmax(0, 1fr))',
            },
          }}
        >
          {contactFields.map((contactField) => (
            <TextField
              key={contactField.key}
              id={`${id}-${contactField.key}`}
              label={contactField.label}
              name={`${source}.${contactField.key}`}
              value={commonValues[contactField.key]}
              onBlur={field.onBlur}
              onChange={(event) => handleCommonChange(contactField.key, event.target.value)}
              placeholder={contactField.placeholder}
              type={contactField.type}
              disabled={disabled}
              slotProps={{
                input: {
                  readOnly,
                },
              }}
              fullWidth
            />
          ))}
        </Box>

        {extraRows.length > 0 ? (
          <Stack spacing={1}>
            {extraRows.map((row) => (
              <Stack
                key={row.id}
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ alignItems: { xs: 'stretch', sm: 'flex-start' } }}
              >
                <TextField
                  label="Ключ"
                  value={row.key}
                  onBlur={field.onBlur}
                  onChange={(event) => handleExtraChange(row.id, { key: event.target.value })}
                  disabled={disabled}
                  slotProps={{
                    input: {
                      readOnly,
                    },
                  }}
                  sx={{ flex: 1 }}
                />
                <TextField
                  label="Значение"
                  value={row.value}
                  onBlur={field.onBlur}
                  onChange={(event) => handleExtraChange(row.id, { value: event.target.value })}
                  disabled={disabled}
                  slotProps={{
                    input: {
                      readOnly,
                    },
                  }}
                  sx={{ flex: 2 }}
                />
                <Tooltip title="Удалить поле">
                  <span>
                    <IconButton
                      aria-label="Удалить поле"
                      color="error"
                      disabled={disabledOrReadOnly}
                      onClick={() => handleRemoveExtraRow(row.id)}
                      sx={{ mt: { sm: 1 } }}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Stack>
            ))}
          </Stack>
        ) : null}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Button
            type="button"
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleAddExtraRow}
            disabled={disabledOrReadOnly}
          >
            Добавить поле
          </Button>
          <Typography
            color="text.secondary"
            variant="caption"
            sx={{
              alignSelf: 'center',
              flex: '1 1 240px',
              minWidth: 0,
              overflowWrap: 'anywhere',
              textAlign: { xs: 'left', sm: 'right' },
            }}
          >
            {previewValue ? JSON.stringify(previewValue) : 'Контакты не заполнены'}
          </Typography>
        </Box>

        {fieldState.error?.message ? (
          <Typography color="error" variant="caption">
            {fieldState.error.message}
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
}

interface StringArrayInputProps {
  source: string;
  label: string;
  validate?: Validator | Validator[];
}

export function StringArrayInput({ source, label, validate }: StringArrayInputProps) {
  return (
    <TextInput
      source={source}
      label={label}
      validate={validate}
      fullWidth
      multiline
      minRows={4}
      helperText="Каждое значение с новой строки"
      format={(value) => (Array.isArray(value) ? value.join('\n') : value || '')}
      parse={(value) =>
        String(value || '')
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean)
      }
    />
  );
}

export function IconUploadInput({ source = 'icon', label = 'Иконка' }) {
  return (
    <FileInput source={source} label={label} accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
      <ImageFilePreview />
    </FileInput>
  );
}

export function AudioUploadInput() {
  return (
    <FileInput source="audio_file" label="Аудиофайл" accept={{ 'audio/*': ['.mp3', '.wav', '.m4a', '.ogg'] }}>
      <AudioFilePreview />
    </FileInput>
  );
}

interface UndoCreateActionProps {
  record: RaRecord;
  resource: string;
}

function UndoCreateAction({ record, resource }: UndoCreateActionProps) {
  const closeNotification = useCloseNotification();
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const redirect = useRedirect();
  const refresh = useRefresh();

  const handleClick = async () => {
    try {
      await dataProvider.delete(resource, {
        id: record.id,
        previousData: record,
      });
      closeNotification();
      redirect('list', resource);
      refresh();
      notify('Действие отменено', {
        type: 'info',
        autoHideDuration: 10000,
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось отменить действие', {
        type: 'error',
        autoHideDuration: 10000,
      });
    }
  };

  return (
    <Button color="primary" size="small" onClick={handleClick}>
      Откатить
    </Button>
  );
}

type CreateWithUndoProps = ComponentProps<typeof Create>;

export function CreateWithUndo(props: CreateWithUndoProps) {
  const {
    mutationOptions,
    redirect: redirectTo,
    ...rest
  } = props;
  const notify = useNotify();
  const redirect = useRedirect();
  const resource = useResourceContext(props) ?? '';
  const { hasEdit, hasShow } = useResourceDefinition(props);
  const finalRedirectTo = redirectTo ?? (hasEdit ? 'edit' : hasShow ? 'show' : 'list');
  const customOnSuccess = mutationOptions?.onSuccess as
    | ((data: RaRecord, ...args: unknown[]) => void)
    | undefined;

  const handleSuccess = (data: RaRecord, ...args: unknown[]) => {
    customOnSuccess?.(data, ...args);
    notify(`resources.${resource}.notifications.created`, {
      type: 'info',
      messageArgs: {
        smart_count: 1,
        _: 'Элемент создан',
      },
      autoHideDuration: 10000,
      action: <UndoCreateAction resource={resource} record={data} />,
    });
    redirect(finalRedirectTo, resource, data.id, data);
  };

  return (
    <Create
      {...rest}
      redirect={redirectTo}
      mutationOptions={{
        ...mutationOptions,
        onSuccess: handleSuccess,
      }}
    />
  );
}

interface InlineCreateToolbarProps {
  onCancel: () => void;
}

function InlineCreateToolbar({ onCancel }: InlineCreateToolbarProps) {
  return (
    <Toolbar sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
      <Button type="button" onClick={onCancel}>
        Отмена
      </Button>
      <SaveButton alwaysEnable />
    </Toolbar>
  );
}

interface InlineCreateDialogProps {
  children: ReactNode;
  getDefaultValues?: (filter?: string) => Record<string, unknown>;
  resource: string;
  title: string;
}

function InlineCreateDialog({
  children,
  getDefaultValues,
  resource,
  title,
}: InlineCreateDialogProps) {
  const { filter, onCancel, onCreate } = useCreateSuggestionContext();
  const notify = useNotify();

  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 6 }}>{title}</DialogTitle>
      <IconButton
        aria-label="Закрыть"
        onClick={onCancel}
        sx={(theme) => ({
          position: 'absolute',
          right: 8,
          top: 8,
          color: theme.palette.grey[500],
        })}
      >
        <CloseIcon />
      </IconButton>
      <DialogContent sx={{ p: 0 }}>
        <CreateBase
          redirect={false}
          resource={resource}
          mutationOptions={{
            onSuccess: (data) => {
              notify(`resources.${resource}.notifications.created`, {
                type: 'info',
                messageArgs: {
                  smart_count: 1,
                  _: 'Элемент создан',
                },
                autoHideDuration: 10000,
                action: <UndoCreateAction resource={resource} record={data} />,
              });
              onCreate(data);
            },
          }}
        >
          <SimpleForm
            key={`${resource}:${filter ?? ''}`}
            defaultValues={getDefaultValues?.(filter)}
            toolbar={<InlineCreateToolbar onCancel={onCancel} />}
            sx={{ px: 3, pb: 2 }}
          >
            {children}
          </SimpleForm>
        </CreateBase>
      </DialogContent>
    </Dialog>
  );
}

function textDefaultValues(field: string) {
  return (filter?: string) => ({
    [field]: filter?.trim() || '',
  });
}

function ZooSuggestionCreate() {
  return (
    <InlineCreateDialog
      resource="zoo"
      title="Новый зоопарк"
      getDefaultValues={textDefaultValues('name')}
    >
      <TextInput source="name" label="Название" validate={required()} fullWidth autoFocus />
      <TextInput source="phone_num" label="Телефон" validate={required()} />
      <TextInput source="description" label="Описание" multiline fullWidth />
      <ContactInfoInput source="contact_info" label="Контакты" />
      <ZooAddressInputs />
      <CoordinateMapInput />
      <NumberInput source="latitude" label="Широта" validate={required()} min={-90} max={90} />
      <NumberInput source="longitude" label="Долгота" validate={required()} min={-180} max={180} />
      <IconUploadInput />
    </InlineCreateDialog>
  );
}

function AnimalSuggestionCreate() {
  return (
    <InlineCreateDialog
      resource="animals"
      title="Новое животное"
      getDefaultValues={textDefaultValues('name')}
    >
      <TextInput source="name" label="Имя" validate={required()} fullWidth autoFocus />
      <KindInput required />
      <ZooInput required />
      <TextInput source="description_short" label="Краткое описание" multiline fullWidth />
      <IconUploadInput />
    </InlineCreateDialog>
  );
}

function QuizSuggestionCreate() {
  return (
    <InlineCreateDialog
      resource="quizzes"
      title="Новая викторина"
      getDefaultValues={textDefaultValues('title')}
    >
      <TextInput source="title" label="Название" validate={required()} fullWidth autoFocus />
      <TextInput source="description" label="Описание" multiline fullWidth />
      <AnimalInput required />
      <AgeCategoryInput required />
      <ActiveInput />
      <IconUploadInput />
    </InlineCreateDialog>
  );
}

function getChoiceDisplayText(record: RaRecord | undefined, optionText: string): string {
  if (!record) {
    return '';
  }

  const value = (record as Record<string, unknown>)[optionText]
    ?? (record as Record<string, unknown>).name
    ?? (record as Record<string, unknown>).title
    ?? record.id;

  return value == null ? '' : String(value);
}

interface ReferenceCreateInputProps {
  create?: ReactElement;
  disabled?: boolean;
  label: string;
  onCreate?: (filter?: string) => Promise<RaRecord | undefined>;
  optionText?: string;
  reference: string;
  source: string;
  validate?: Validator | Validator[];
}

interface ReferenceOptionActionsProps {
  label: string;
  onDelete: (record: RaRecord) => void;
  onEdit: (record: RaRecord) => void;
  optionText: string;
}

function stopOptionAction(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

function ReferenceOptionActions({
  label,
  onDelete,
  onEdit,
  optionText,
}: ReferenceOptionActionsProps) {
  const record = useRecordContext<RaRecord>();
  const text = getChoiceDisplayText(record, optionText);

  if (!record || record.id == null) {
    return <Box component="span">{text}</Box>;
  }

  return (
    <Box
      component="span"
      sx={{
        alignItems: 'center',
        display: 'flex',
        gap: 1,
        minWidth: 0,
        width: '100%',
      }}
    >
      <Box
        component="span"
        sx={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </Box>
      <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0, gap: 0.25 }}>
        <Tooltip title={`Редактировать ${label.toLocaleLowerCase('ru-RU')}`}>
          <IconButton
            aria-label={`Редактировать ${text}`}
            color="primary"
            edge="end"
            onClick={(event) => {
              stopOptionAction(event);
              onEdit(record);
            }}
            onMouseDown={stopOptionAction}
            size="small"
          >
            <EditIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={`Удалить ${label.toLocaleLowerCase('ru-RU')}`}>
          <IconButton
            aria-label={`Удалить ${text}`}
            color="error"
            edge="end"
            onClick={(event) => {
              stopOptionAction(event);
              onDelete(record);
            }}
            onMouseDown={stopOptionAction}
            size="small"
          >
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

interface ConfirmActionDialogProps {
  confirmColor?: 'primary' | 'error';
  confirmLabel: string;
  content: string;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
  title: string;
}

function ConfirmActionDialog({
  confirmColor = 'primary',
  confirmLabel,
  content,
  isPending,
  onClose,
  onConfirm,
  open,
  title,
}: ConfirmActionDialogProps) {
  return (
    <Dialog open={open} onClose={isPending ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{content}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isPending}>
          Отмена
        </Button>
        <Button
          onClick={onConfirm}
          color={confirmColor}
          disabled={isPending}
          variant="contained"
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface CreateDialogLifecycleProps {
  children: ReactElement;
  onClose: () => void;
  onOpen: () => void;
}

function CreateDialogLifecycle({ children, onClose, onOpen }: CreateDialogLifecycleProps) {
  useEffect(() => {
    onOpen();
    return onClose;
  }, []);

  return children;
}

function ReferenceCreateInput({
  create,
  disabled = false,
  label,
  onCreate,
  optionText = 'name',
  reference,
  source,
  validate,
}: ReferenceCreateInputProps) {
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const refresh = useRefresh();
  const createLabel = `Создать ${label.toLocaleLowerCase('ru-RU')}`;
  const [isAutocompleteOpen, setAutocompleteOpen] = useState(false);
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<RaRecord | null>(null);
  const [deleteRecord, setDeleteRecord] = useState<RaRecord | null>(null);
  const [editValue, setEditValue] = useState('');
  const [isEditConfirmOpen, setEditConfirmOpen] = useState(false);
  const [isSavingEdit, setSavingEdit] = useState(false);
  const [isDeleting, setDeleting] = useState(false);
  const wrappedCreate = create ? (
    <CreateDialogLifecycle
      onOpen={() => {
        setCreateDialogOpen(true);
        setAutocompleteOpen(false);
      }}
      onClose={() => setCreateDialogOpen(false)}
    >
      {create}
    </CreateDialogLifecycle>
  ) : undefined;
  const openEditDialog = (record: RaRecord) => {
    setAutocompleteOpen(false);
    setEditRecord(record);
    setEditValue(getChoiceDisplayText(record, optionText));
    setEditConfirmOpen(false);
  };
  const closeEditDialog = () => {
    if (isSavingEdit) {
      return;
    }

    setEditRecord(null);
    setEditConfirmOpen(false);
  };
  const openDeleteDialog = (record: RaRecord) => {
    setAutocompleteOpen(false);
    setDeleteRecord(record);
  };
  const closeDeleteDialog = () => {
    if (isDeleting) {
      return;
    }

    setDeleteRecord(null);
  };
  const handleConfirmEdit = async () => {
    const nextValue = editValue.trim();
    if (!editRecord || !nextValue) {
      return;
    }

    setSavingEdit(true);

    try {
      await dataProvider.update(reference, {
        id: editRecord.id,
        data: {
          ...editRecord,
          [optionText]: nextValue,
        },
        previousData: editRecord,
      });
      notify('Элемент обновлен', {
        type: 'info',
        autoHideDuration: 10000,
      });
      setEditRecord(null);
      setEditConfirmOpen(false);
      refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось обновить запись', {
        type: 'error',
        autoHideDuration: 10000,
      });
    } finally {
      setSavingEdit(false);
    }
  };
  const handleConfirmDelete = async () => {
    if (!deleteRecord) {
      return;
    }

    setDeleting(true);

    try {
      await dataProvider.delete(reference, {
        id: deleteRecord.id,
        previousData: deleteRecord,
      });
      notify('Элемент удален', {
        type: 'info',
        autoHideDuration: 10000,
      });
      setDeleteRecord(null);
      refresh();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось удалить запись', {
        type: 'error',
        autoHideDuration: 10000,
      });
    } finally {
      setDeleting(false);
    }
  };
  const editRecordText = getChoiceDisplayText(editRecord ?? undefined, optionText);
  const deleteRecordText = getChoiceDisplayText(deleteRecord ?? undefined, optionText);
  const normalizedEditValue = editValue.trim();
  const normalizedEditRecordText = editRecordText.trim();
  const isEditChanged = normalizedEditValue !== '' && normalizedEditValue !== normalizedEditRecordText;

  return (
    <>
      <ReferenceInput
        source={source}
        reference={reference}
        perPage={25}
        sort={{ field: optionText, order: 'ASC' }}
      >
        <AutocompleteInput
          create={wrappedCreate}
          createLabel={createLabel}
          createItemLabel={(filter) => (
            filter ? `Создать «${filter}»` : createLabel
          )}
          disabled={disabled}
          fullWidth
          inputText={(record) => getChoiceDisplayText(record, optionText)}
          label={label}
          matchSuggestion={(filter, record) =>
            getChoiceDisplayText(record, optionText)
              .toLocaleLowerCase('ru-RU')
              .includes(filter.toLocaleLowerCase('ru-RU'))
          }
          onCreate={onCreate}
          onClose={() => setAutocompleteOpen(false)}
          optionText={(
            <ReferenceOptionActions
              label={label}
              onDelete={openDeleteDialog}
              onEdit={openEditDialog}
              optionText={optionText}
            />
          )}
          slotProps={{
            listbox: {
              sx: {
                maxHeight: 280,
                py: 0.5,
                '& .MuiAutocomplete-option': {
                  minHeight: 36,
                  py: 0.25,
                },
              },
            },
            paper: {
              sx: {
                maxHeight: 320,
              },
            },
            popper: {
              sx: {
                zIndex: (theme) => theme.zIndex.modal + 1,
              },
            },
          }}
          open={isAutocompleteOpen && !isCreateDialogOpen}
          onOpen={() => {
            if (!isCreateDialogOpen) {
              setAutocompleteOpen(true);
            }
          }}
          validate={validate}
        />
      </ReferenceInput>
      <Dialog open={Boolean(editRecord)} onClose={closeEditDialog} fullWidth maxWidth="sm">
        <DialogTitle>Редактировать {label.toLocaleLowerCase('ru-RU')}</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <TextField
            autoFocus
            disabled={isSavingEdit}
            fullWidth
            label={label}
            margin="normal"
            onChange={(event) => setEditValue(event.target.value)}
            value={editValue}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeEditDialog} disabled={isSavingEdit}>
            Отмена
          </Button>
          <Button
            onClick={() => setEditConfirmOpen(true)}
            disabled={!isEditChanged || isSavingEdit}
            variant="contained"
          >
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmActionDialog
        open={isEditConfirmOpen}
        title="Подтвердить изменение"
        content={`Сохранить новое значение «${normalizedEditValue}» вместо «${editRecordText}»?`}
        confirmLabel="Сохранить"
        isPending={isSavingEdit}
        onClose={() => {
          if (!isSavingEdit) {
            setEditConfirmOpen(false);
          }
        }}
        onConfirm={handleConfirmEdit}
      />
      <ConfirmActionDialog
        open={Boolean(deleteRecord)}
        title="Подтвердить удаление"
        content={`Удалить «${deleteRecordText}»?`}
        confirmLabel="Удалить"
        confirmColor="error"
        isPending={isDeleting}
        onClose={closeDeleteDialog}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

interface ClassifierReferenceInputProps {
  label: string;
  reference: string;
  source: string;
  validate?: Validator | Validator[];
}

function ClassifierReferenceInput({
  label,
  reference,
  source,
  validate,
}: ClassifierReferenceInputProps) {
  const dataProvider = useDataProvider();
  const notify = useNotify();

  const handleCreate = async (filter?: string) => {
    const name = filter?.trim();

    if (!name) {
      return undefined;
    }

    try {
      const { data } = await dataProvider.create(reference, {
        data: { name },
      });
      notify(`resources.${reference}.notifications.created`, {
        type: 'info',
        messageArgs: {
          smart_count: 1,
          _: 'Элемент создан',
        },
        autoHideDuration: 10000,
        action: <UndoCreateAction resource={reference} record={data} />,
      });

      return data;
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось создать запись', {
        type: 'error',
        autoHideDuration: 10000,
      });
      return undefined;
    }
  };

  return (
    <ReferenceCreateInput
      source={source}
      reference={reference}
      label={label}
      validate={validate}
      onCreate={handleCreate}
    />
  );
}

export function AgeCategoryInput({ required: isRequired = false } = {}) {
  return (
    <ClassifierReferenceInput
      source="age_category_id"
      reference="ageCategories"
      label="Возрастная категория"
      validate={isRequired ? required() : undefined}
    />
  );
}

export function ZooInput({ required: isRequired = false } = {}) {
  return (
    <ReferenceCreateInput
      source="zoo_id"
      reference="zoo"
      label="Зоопарк"
      validate={isRequired ? required() : undefined}
      create={<ZooSuggestionCreate />}
    />
  );
}

export function KindInput({ required: isRequired = false } = {}) {
  return (
    <ClassifierReferenceInput
      source="kind_id"
      reference="kinds"
      label="Вид"
      validate={isRequired ? required() : undefined}
    />
  );
}

export function AnimalInput({ required: isRequired = false, disabled = false } = {}) {
  return (
    <ReferenceCreateInput
      source="animal_id"
      reference="animals"
      label="Животное"
      disabled={disabled}
      validate={isRequired ? required() : undefined}
      create={<AnimalSuggestionCreate />}
    />
  );
}

function questionTypeChoiceName(record: RaRecord): string {
  const name = (record as Record<string, unknown>).name;

  if (name != null) {
    return String(name);
  }

  return `Тип #${record.id}`;
}

export function QuestionTypeInput({ required: isRequired = false } = {}) {
  const {
    data: questionTypes = [],
    error,
    isPending,
  } = useGetList('questionTypes', {
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'code', order: 'ASC' },
    filter: {},
  });
  const choices = useMemo(
    () => questionTypes.map((questionType) => ({
      id: questionType.id,
      name: questionTypeChoiceName(questionType),
    })),
    [questionTypes],
  );

  return (
    <SelectInput
      source="question_type_id"
      label="Тип вопроса"
      choices={choices}
      disabled={isPending}
      emptyText="Выберите тип вопроса"
      fullWidth
      helperText={error ? 'Не удалось загрузить типы вопросов' : undefined}
      validate={isRequired ? required() : undefined}
    />
  );
}

export function ZooAddressInputs() {
  return (
    <>
      <ClassifierReferenceInput
        source="city_id"
        reference="cities"
        label="Город"
        validate={required()}
      />
      <ClassifierReferenceInput
        source="street_id"
        reference="streets"
        label="Улица"
        validate={required()}
      />
      <ClassifierReferenceInput
        source="house_id"
        reference="houses"
        label="Дом"
        validate={required()}
      />
    </>
  );
}

export function ActiveInput() {
  return <BooleanInput source="is_active" label="Активно" defaultValue />;
}

export function OrderInput() {
  return <NumberInput source="order" label="Порядок" min={0} />;
}

export function QuizInput() {
  return (
    <ReferenceCreateInput
      source="quiz_id"
      reference="quizzes"
      label="Викторина"
      optionText="title"
      validate={required()}
      create={<QuizSuggestionCreate />}
    />
  );
}

export function LockedOnEdit({ children }: { children: React.ReactNode }) {
  return (
    <FormDataConsumer>
      {({ formData }) => (formData?.id ? null : children)}
    </FormDataConsumer>
  );
}
