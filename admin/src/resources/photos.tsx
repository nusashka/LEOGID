import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
import DeleteIcon from '@mui/icons-material/Delete';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useState, type ChangeEvent, type MouseEvent } from 'react';
import {
  AutocompleteInput,
  Datagrid,
  DeleteButton,
  FormDataConsumer,
  FileInput,
  List,
  NumberField,
  NumberInput,
  ReferenceField,
  ReferenceInput,
  SelectInput,
  Show,
  SimpleForm,
  SimpleShowLayout,
  TextField,
  TextInput,
  required,
  useDataProvider,
  useGetList,
  useNotify,
  useRecordContext,
  useRefresh,
  type DataProvider,
  type Identifier,
  type RaRecord,
} from 'react-admin';
import {
  CreateWithUndo,
  ImageFilePreview,
  ImagePreviewField,
  getMediaName,
  resolveUploadUrl,
} from './common';

export type PhotoContentType = 'zoo' | 'animal';

interface PhotoRecord extends RaRecord {
  content_type?: string;
  description?: string | null;
  file_path?: string | null;
  filename?: string | null;
  object_id?: number | string;
}

const PHOTO_CONTENT_CHOICES: Array<{ id: PhotoContentType; name: string }> = [
  { id: 'zoo', name: 'Зоопарк' },
  { id: 'animal', name: 'Животное' },
];

const filters = [
  <TextInput key="q" source="q" label="Поиск" alwaysOn />,
  <SelectInput key="content_type" source="content_type" label="Тип объекта" choices={PHOTO_CONTENT_CHOICES} />,
  <NumberInput key="object_id" source="object_id" label="ID объекта" min={1} />,
];

function getPhotoObjectResource(contentType: unknown): 'zoo' | 'animals' | null {
  if (contentType === 'zoo') {
    return 'zoo';
  }

  if (contentType === 'animal') {
    return 'animals';
  }

  return null;
}

function getPhotoObjectLabel(contentType: PhotoContentType): string {
  return contentType === 'zoo' ? 'Зоопарк' : 'Животное';
}

function PhotoObjectInput() {
  return (
    <FormDataConsumer>
      {({ formData }) => {
        const contentType = formData?.content_type;
        const resource = getPhotoObjectResource(contentType);

        if (!resource) {
          return (
            <NumberInput
              source="object_id"
              label="ID объекта"
              validate={required()}
              min={1}
            />
          );
        }

        return (
          <ReferenceInput
            key={resource}
            source="object_id"
            reference={resource}
            perPage={25}
            sort={{ field: 'name', order: 'ASC' }}
          >
            <AutocompleteInput
              fullWidth
              label={getPhotoObjectLabel(contentType as PhotoContentType)}
              optionText="name"
              validate={required()}
            />
          </ReferenceInput>
        );
      }}
    </FormDataConsumer>
  );
}

function PhotoObjectField(_props: { label?: string }) {
  const record = useRecordContext<PhotoRecord>();
  const resource = getPhotoObjectResource(record?.content_type);

  if (!record || !resource) {
    return (
      <Typography color="text.secondary" variant="body2">
        {record?.object_id ? `#${record.object_id}` : 'Не указан'}
      </Typography>
    );
  }

  return (
    <ReferenceField source="object_id" reference={resource} link="show">
      <TextField source="name" />
    </ReferenceField>
  );
}

function extractGalleryFiles(value: unknown): File[] {
  if (!value) {
    return [];
  }

  if (typeof File !== 'undefined' && value instanceof File) {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(extractGalleryFiles);
  }

  if (typeof value === 'object' && 'rawFile' in value) {
    const rawFile = (value as { rawFile?: unknown }).rawFile;
    return rawFile instanceof File ? [rawFile] : [];
  }

  return [];
}

export function PhotoGalleryInput({ source = 'gallery', label = 'Фотогалерея' }) {
  return (
    <FileInput source={source} label={label} multiple accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
      <ImageFilePreview />
    </FileInput>
  );
}

export async function createAttachedPhotos({
  contentType,
  dataProvider,
  description,
  files,
  objectId,
}: {
  contentType: PhotoContentType;
  dataProvider: DataProvider;
  description?: string;
  files: unknown;
  objectId: Identifier;
}): Promise<number> {
  const galleryFiles = extractGalleryFiles(files);

  for (const file of galleryFiles) {
    await dataProvider.create('photos', {
      data: {
        content_type: contentType,
        object_id: objectId,
        description,
        file,
      },
    });
  }

  return galleryFiles.length;
}

function stopGalleryAction(event: MouseEvent<HTMLElement>) {
  event.stopPropagation();
}

function GalleryPhotoCard({
  onDelete,
  photo,
}: {
  onDelete: (photo: PhotoRecord) => void;
  photo: PhotoRecord;
}) {
  const url = resolveUploadUrl(photo.file_path, 'photos');
  const mediaName = photo.filename || getMediaName(photo.file_path) || `Фото #${photo.id}`;
  const [isPreviewOpen, setPreviewOpen] = useState(false);

  return (
    <Box
      sx={(theme) => ({
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 1,
        minWidth: 0,
        overflow: 'hidden',
      })}
    >
      <Box
        component={url ? 'button' : 'div'}
        onClick={url ? () => setPreviewOpen(true) : undefined}
        sx={(theme) => ({
          alignItems: 'center',
          aspectRatio: '4 / 3',
          bgcolor: theme.palette.action.hover,
          border: 0,
          color: theme.palette.text.secondary,
          cursor: url ? 'pointer' : 'default',
          display: 'flex',
          justifyContent: 'center',
          overflow: 'hidden',
          p: 0,
          position: 'relative',
          width: '100%',
        })}
        type={url ? 'button' : undefined}
      >
        {url ? (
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
        ) : (
          <Typography variant="body2">Нет файла</Typography>
        )}
        <Stack
          direction="row"
          spacing={0.75}
          sx={{
            position: 'absolute',
            right: 8,
            top: 8,
          }}
        >
          {url ? (
            <Tooltip title="Открыть на весь экран">
              <IconButton
                aria-label="Открыть фото на весь экран"
                onClick={(event) => {
                  stopGalleryAction(event);
                  setPreviewOpen(true);
                }}
                size="small"
                sx={{
                  bgcolor: 'rgba(17, 24, 39, 0.72)',
                  color: 'common.white',
                  '&:hover': {
                    bgcolor: 'rgba(17, 24, 39, 0.88)',
                  },
                }}
              >
                <FullscreenIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}
          <Tooltip title="Удалить фото">
            <IconButton
              aria-label="Удалить фото"
              onClick={(event) => {
                stopGalleryAction(event);
                onDelete(photo);
              }}
              size="small"
              sx={{
                bgcolor: 'rgba(17, 24, 39, 0.72)',
                color: 'error.light',
                '&:hover': {
                  bgcolor: 'rgba(17, 24, 39, 0.88)',
                },
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
      <Box sx={{ minWidth: 0, px: 1.25, py: 1 }}>
        <Typography
          title={mediaName}
          variant="body2"
          sx={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {mediaName}
        </Typography>
        {photo.description ? (
          <Typography
            color="text.secondary"
            title={photo.description}
            variant="caption"
            sx={{
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 2,
              display: '-webkit-box',
              overflow: 'hidden',
            }}
          >
            {photo.description}
          </Typography>
        ) : null}
      </Box>
      <Dialog fullScreen onClose={() => setPreviewOpen(false)} open={isPreviewOpen}>
        <DialogTitle>{mediaName}</DialogTitle>
        <DialogContent
          sx={{
            alignItems: 'center',
            bgcolor: 'common.black',
            display: 'flex',
            justifyContent: 'center',
            p: 0,
          }}
        >
          {url ? (
            <Box
              alt={mediaName}
              component="img"
              src={url}
              sx={{
                display: 'block',
                maxHeight: 'calc(100vh - 128px)',
                maxWidth: '100%',
                objectFit: 'contain',
              }}
            />
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>Закрыть</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export function AttachedPhotoGallery({
  contentType,
  title = 'Фотогалерея',
}: {
  contentType: PhotoContentType;
  title?: string;
}) {
  const record = useRecordContext<RaRecord>();
  const objectId = record?.id ?? -1;
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const refresh = useRefresh();
  const [isUploading, setUploading] = useState(false);
  const [isDeleting, setDeleting] = useState(false);
  const [photoToDelete, setPhotoToDelete] = useState<PhotoRecord | null>(null);
  const {
    data: photos = [],
    error,
    isPending,
    refetch,
  } = useGetList<PhotoRecord>('photos', {
    filter: {
      content_type: contentType,
      object_id: objectId,
    },
    pagination: { page: 1, perPage: 100 },
    sort: { field: 'id', order: 'DESC' },
  });

  const reloadPhotos = async () => {
    refresh();
    await refetch();
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = '';

    if (!record?.id || files.length === 0) {
      return;
    }

    setUploading(true);

    try {
      const createdCount = await createAttachedPhotos({
        contentType,
        dataProvider,
        files,
        objectId: record.id,
      });
      notify(`Фото добавлены: ${createdCount}`, {
        type: 'info',
        autoHideDuration: 10000,
      });
      await reloadPhotos();
    } catch (uploadError) {
      notify(uploadError instanceof Error ? uploadError.message : 'Не удалось добавить фото', {
        type: 'error',
        autoHideDuration: 10000,
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!photoToDelete) {
      return;
    }

    setDeleting(true);

    try {
      await dataProvider.delete('photos', {
        id: photoToDelete.id,
        previousData: photoToDelete,
      });
      notify('Фото удалено', {
        type: 'info',
        autoHideDuration: 10000,
      });
      setPhotoToDelete(null);
      await reloadPhotos();
    } catch (deleteError) {
      notify(deleteError instanceof Error ? deleteError.message : 'Не удалось удалить фото', {
        type: 'error',
        autoHideDuration: 10000,
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box sx={{ mt: 2, width: '100%' }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
      >
        <Box>
          <Typography variant="h6">{title}</Typography>
          <Typography color="text.secondary" variant="body2">
            {isPending ? 'Загрузка...' : `Фото: ${photos.length}`}
          </Typography>
        </Box>
        <Button
          component="label"
          disabled={!record?.id || isUploading}
          startIcon={isUploading ? <CircularProgress size={18} /> : <AddPhotoAlternateIcon />}
          variant="outlined"
        >
          Добавить фото
          <Box
            component="input"
            hidden
            accept="image/png,image/jpeg,image/jpg,image/webp"
            disabled={!record?.id || isUploading}
            multiple
            onChange={handleUpload}
            type="file"
          />
        </Button>
      </Stack>

      {error ? (
        <Alert severity="warning">Не удалось загрузить фотографии</Alert>
      ) : isPending ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', py: 2 }}>
          <CircularProgress size={20} />
          <Typography color="text.secondary">Загружаем фотографии...</Typography>
        </Stack>
      ) : photos.length > 0 ? (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              sm: 'repeat(auto-fill, minmax(220px, 280px))',
            },
            justifyContent: 'start',
          }}
        >
          {photos.map((photo) => (
            <GalleryPhotoCard
              key={photo.id}
              onDelete={setPhotoToDelete}
              photo={photo}
            />
          ))}
        </Box>
      ) : (
        <Alert severity="info">Фотографии не прикреплены.</Alert>
      )}

      <Dialog open={Boolean(photoToDelete)} onClose={isDeleting ? undefined : () => setPhotoToDelete(null)} fullWidth maxWidth="xs">
        <DialogTitle>Удалить фото</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Фото будет удалено из фотогалереи и откреплено от объекта.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button disabled={isDeleting} onClick={() => setPhotoToDelete(null)}>
            Отмена
          </Button>
          <Button color="error" disabled={isDeleting} onClick={handleDelete} variant="contained">
            Удалить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export function PhotoList() {
  return (
    <List filters={filters} perPage={25} sort={{ field: 'id', order: 'DESC' }}>
      <Datagrid rowClick="show">
        <NumberField source="id" label="ID" />
        <TextField source="filename" label="Файл" />
        <TextField source="content_type" label="Тип" />
        <NumberField source="object_id" label="ID объекта" />
        <PhotoObjectField label="Объект" />
        <TextField source="description" label="Описание" />
        <ImagePreviewField source="file_path" label="Фото" uploadFolder="photos" fullScreenPreview />
        <DeleteButton />
      </Datagrid>
    </List>
  );
}

export function PhotoShow() {
  return (
    <Show>
      <SimpleShowLayout>
        <NumberField source="id" label="ID" />
        <ImagePreviewField source="file_path" label="Фото" uploadFolder="photos" size="large" fullScreenPreview />
        <TextField source="filename" label="Файл" />
        <TextField source="file_path" label="Путь" />
        <TextField source="content_type" label="Тип объекта" />
        <NumberField source="object_id" label="ID объекта" />
        <PhotoObjectField label="Объект" />
        <TextField source="description" label="Описание" />
      </SimpleShowLayout>
    </Show>
  );
}

export function PhotoCreate() {
  return (
    <CreateWithUndo>
      <SimpleForm>
        <SelectInput source="content_type" label="Тип объекта" choices={PHOTO_CONTENT_CHOICES} validate={required()} />
        <PhotoObjectInput />
        <TextInput source="description" label="Описание" multiline fullWidth />
        <FileInput source="file" label="Фото" validate={required()} accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] }}>
          <ImageFilePreview />
        </FileInput>
      </SimpleForm>
    </CreateWithUndo>
  );
}
