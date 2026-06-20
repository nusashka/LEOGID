import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import CategoryIcon from '@mui/icons-material/Category';
import DescriptionIcon from '@mui/icons-material/Description';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import PetsIcon from '@mui/icons-material/Pets';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import QuizIcon from '@mui/icons-material/Quiz';
import StorefrontIcon from '@mui/icons-material/Storefront';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import { useGetList } from 'react-admin';

const tiles = [
  { resource: 'animals', label: 'Животные', icon: PetsIcon },
  { resource: 'zoo', label: 'Зоопарки', icon: StorefrontIcon },
  { resource: 'quizzes', label: 'Викторины', icon: QuizIcon },
  { resource: 'questions', label: 'Вопросы', icon: HelpOutlineIcon },
  { resource: 'descriptions', label: 'Описания', icon: DescriptionIcon },
  { resource: 'audio', label: 'Аудио', icon: AudiotrackIcon },
  { resource: 'photos', label: 'Фото', icon: PhotoLibraryIcon },
  { resource: 'characteristics', label: 'Характеристики', icon: CategoryIcon },
];

function ResourceCount({ resource, label, icon: Icon }: (typeof tiles)[number]) {
  const { total, isPending, error } = useGetList(resource, {
    pagination: { page: 1, perPage: 1 },
    sort: { field: 'id', order: 'DESC' },
  });

  return (
    <Card sx={{ height: '100%', borderRadius: 2 }}>
      <CardContent>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box
            sx={{
              width: 44,
              height: 44,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 1.5,
              bgcolor: 'primary.50',
              color: 'primary.main',
            }}
          >
            <Icon />
          </Box>
          <Box>
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="h5" fontWeight={700}>
              {error ? '—' : isPending ? '...' : total}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export function Dashboard() {
  return (
    <Box sx={{ p: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" fontWeight={800}>
            Админ-панель
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Управление контентом LEOGID
          </Typography>
        </Box>

        <Grid container spacing={2}>
          {tiles.map((tile) => (
            <Grid key={tile.resource} size={{ xs: 12, sm: 6, md: 3 }}>
              <ResourceCount {...tile} />
            </Grid>
          ))}
        </Grid>
      </Stack>
    </Box>
  );
}
