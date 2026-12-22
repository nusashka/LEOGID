import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Link,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { LinkBase, Title, useCreatePath, useLocation, useLogoutIfAccessDenied, useNavigate } from 'react-admin';
import { getContentQuality, type ContentQualityRow } from '../providers/contentQuality';

const TITLE = 'Качество контента';
const PAGE_SIZE = 25;
const wideColumn = { display: { xs: 'none', lg: 'table-cell' } };
const questionTone = { none: 'error', insufficient: 'warning', ready: 'success' } as const;
const questionDetail = { none: 'Нет активных', insufficient: 'Меньше 5', ready: 'Достаточно' };

function readFilterId(value: string | null) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? String(id) : '';
}

function CoverageFilter({
  id, label, allLabel, value, options, onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: string;
  options: { id: number; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      select
      fullWidth
      id={id}
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      size="small"
      sx={{ bgcolor: 'background.paper', '& .MuiInputBase-root': { minHeight: 44 } }}
      slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
    >
      <MenuItem value="">{allLabel}</MenuItem>
      {value && !options.some((option) => String(option.id) === value) && (
        <MenuItem value={value}>#{value}</MenuItem>
      )}
      {options.map((option) => (
        <MenuItem key={option.id} value={String(option.id)}>{option.name}</MenuItem>
      ))}
    </TextField>
  );
}

function StatusLink({
  resource, id, defaults, action, context, label, detail, tone,
}: {
  resource: 'quizzes' | 'descriptions' | 'audio';
  id: number | null;
  defaults: Record<string, number>;
  action: string;
  context: string;
  label: string;
  detail?: string;
  tone: 'error' | 'warning' | 'success';
}) {
  const createPath = useCreatePath();
  const path = id === null
    ? `${createPath({ type: 'create', resource })}?${new URLSearchParams({ source: JSON.stringify(defaults) })}`
    : createPath({ type: 'edit', resource, id });
  const Icon = id === null ? AddIcon : EditOutlinedIcon;

  return (
    <Tooltip title={action}>
      <Link
        component={LinkBase}
        to={path}
        color="inherit"
        underline="hover"
        aria-label={`${action}. ${context}. ${label}${detail ? `, ${detail}` : ''}`}
        sx={{
          display: { xs: 'grid', sm: 'flex' },
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          alignContent: 'center',
          alignItems: 'center',
          gap: { xs: 0.25, sm: 0.75 },
          minHeight: 44,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{
            display: { xs: 'none', sm: 'block' },
            width: 7,
            height: 7,
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: `${tone}.main`,
          }}
        />
        <Box component="span" sx={{ display: { xs: 'contents', sm: 'block' }, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography component="span" variant="body2" sx={{ display: 'block', gridColumn: 1, gridRow: 1, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {label}
          </Typography>
          {detail && (
            <Typography component="span" variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1', gridRow: 2 }}>
              {detail}
            </Typography>
          )}
        </Box>
        <Icon aria-hidden sx={{ gridColumn: 2, gridRow: 1, fontSize: { xs: 15, sm: 17 }, flexShrink: 0, color: 'text.secondary' }} />
      </Link>
    </Tooltip>
  );
}

function CoverageTableRow({ row, zoo, age, metadata }: {
  row: ContentQualityRow; zoo: string; age: string; metadata: string;
}) {
  const defaults = { animal_id: row.animal_id, age_category_id: row.age_category_id };
  const context = `${row.animal_name}, ${zoo}, ${age}`;
  const descriptionStatus = row.has_description
    ? row.description_source === 'kind' ? 'По виду' : 'Есть'
    : row.description_id === null ? 'Нет' : 'Пусто';
  const audioStatus = row.has_playable_audio ? 'Есть' : row.audio_id === null ? 'Нет' : 'Нет файла';

  return (
    <TableRow hover sx={{
      display: { xs: 'grid', sm: 'table-row' },
      gridTemplateColumns: { xs: 'repeat(3, minmax(0, 1fr))' },
      borderBottom: { xs: '1px solid', sm: 'none' },
      borderColor: 'divider',
      py: { xs: 0.75, sm: 0 },
      '& > .MuiTableCell-root': { borderBottom: { xs: 0, sm: undefined } },
    }}>
      <TableCell component="th" scope="row">
        <Typography variant="body2" fontWeight={700}>{row.animal_name}</Typography>
        {metadata && <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', lg: 'none' } }}>
          {metadata}
        </Typography>}
      </TableCell>
      <TableCell sx={wideColumn}>{zoo}</TableCell>
      <TableCell sx={wideColumn}>{age}</TableCell>
      <TableCell>
        <MobileMetric label="Вопросы" />
        <StatusLink
          resource="quizzes"
          id={row.quiz_id}
          defaults={defaults}
          action={row.quiz_id === null ? 'Создать викторину' : 'Редактировать викторину'}
          context={context}
          label={String(row.active_questions)}
          detail={
            row.quiz_id === null ? 'Нет викторины'
              : row.quiz_is_active === false ? 'Выключена' : questionDetail[row.question_status]
          }
          tone={questionTone[row.question_status]}
        />
      </TableCell>
      <TableCell>
        <MobileMetric label="Описание" />
        <StatusLink
          resource="descriptions"
          id={row.description_id}
          defaults={{ ...defaults, kind_id: row.kind_id }}
          action={row.description_id === null ? 'Создать описание'
            : `${row.has_description ? 'Редактировать' : 'Заполнить'} ${row.description_source === 'kind' ? 'описание вида' : 'описание'}`}
          context={context}
          label={descriptionStatus}
          tone={row.has_description ? 'success' : 'error'}
        />
      </TableCell>
      <TableCell>
        <MobileMetric label="Аудио" />
        <StatusLink
          resource="audio"
          id={row.audio_id}
          defaults={defaults}
          action={row.audio_id === null ? 'Создать аудио' : row.has_playable_audio ? 'Редактировать аудио' : 'Загрузить аудиофайл'}
          context={context}
          label={audioStatus}
          tone={row.has_playable_audio ? 'success' : 'error'}
        />
      </TableCell>
    </TableRow>
  );
}

function MobileMetric({ label }: { label: string }) {
  return <Typography component="span" variant="caption" color="text.secondary"
    sx={{ display: { xs: 'block', sm: 'none' }, lineHeight: 1.15 }}>{label}</Typography>;
}

export function ContentQuality() {
  const location = useLocation();
  const navigate = useNavigate();
  const logoutIfAccessDenied = useLogoutIfAccessDenied();
  const search = new URLSearchParams(location.search);
  const zooId = readFilterId(search.get('zoo_id'));
  const ageId = readFilterId(search.get('age_category_id'));
  const problemsOnly = search.get('problems') === '1';

  const { data, error, isFetching, isPending, isPlaceholderData, refetch } = useQuery({
    queryKey: ['contentQuality', zooId, ageId],
    queryFn: ({ signal }) => getContentQuality(zooId, ageId, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });
  useEffect(() => {
    if (error) void logoutIfAccessDenied(error);
  }, [error, logoutIfAccessDenied]);

  const zoos = data?.zoos ?? [];
  const ages = (data?.age_categories ?? []).map((age) => ({ id: age.id, name: age.name?.trim() || age.code }));
  const zooNames = new Map(zoos.map((zoo) => [zoo.id, zoo.name]));
  const ageNames = new Map(ages.map((age) => [age.id, age.name]));
  const rows = isPlaceholderData ? [] : data?.rows ?? [];
  const problemRows = rows.filter((row) =>
    row.question_status !== 'ready' || !row.has_description || !row.has_playable_audio
  );
  const visibleRows = problemsOnly ? problemRows : rows;
  const page = Math.min(Number(readFilterId(search.get('page')) || '1') - 1,
    Math.max(0, Math.ceil(visibleRows.length / PAGE_SIZE) - 1));

  function changeSearch(key: string, value: string) {
    if (value) search.set(key, value);
    else search.delete(key);
    if (key !== 'page') search.delete('page');
    const query = search.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : '' }, { replace: true });
  }

  return (
    <Box component="section" aria-label={TITLE} sx={{ contain: 'inline-size', minWidth: 0, px: { xs: 0.5, sm: 2 }, py: { xs: 2, sm: 3 } }}>
      <Title title={TITLE} />
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 1.5, alignItems: 'start' }}>
          <Box sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 280px) minmax(0, 240px) auto' },
            alignItems: 'center',
            gap: 1.5,
          }}>
            <CoverageFilter id="quality-zoo" label="Зоопарк" allLabel="Все зоопарки"
              value={zooId} options={zoos} onChange={(value) => changeSearch('zoo_id', value)} />
            <CoverageFilter id="quality-age" label="Возраст" allLabel="Все возрасты"
              value={ageId} options={ages} onChange={(value) => changeSearch('age_category_id', value)} />
            <FormControlLabel
              sx={{ mx: 0, minHeight: 44, '& .MuiFormControlLabel-label': { fontSize: '0.875rem' } }}
              control={<Checkbox checked={problemsOnly} onChange={(_, checked) => changeSearch('problems', checked ? '1' : '')} />}
              label="Только с проблемами"
            />
          </Box>
          <Tooltip title="Обновить данные">
            <span>
              <IconButton
                aria-label="Обновить данные"
                color="primary"
                disabled={isFetching}
                onClick={() => void refetch()}
                sx={{ width: 44, height: 44, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}
              >
                <RefreshIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {error ? (
          <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => void refetch()}>Повторить</Button>}>
            Не удалось загрузить данные о качестве контента.
          </Alert>
        ) : isPending || isPlaceholderData ? (
          <Box role="status">
            <LinearProgress aria-label="Загрузка данных" />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Загружаем данные…</Typography>
          </Box>
        ) : (
          <Box aria-busy={isFetching} sx={{ minWidth: 0 }}>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={2} role="status" sx={{ mb: 1 }}>
              <Typography variant="body2" color="text.secondary">
                Позиций: <strong>{rows.length}</strong>{' · '}
                <Box component="span" sx={{ color: problemRows.length ? 'error.main' : 'text.secondary' }}>
                  с пробелами: <strong>{problemRows.length}</strong>
                </Box>
              </Typography>
            </Stack>
            <Box sx={{ height: 4 }}>
              {isFetching && <LinearProgress aria-label="Обновление данных" />}
            </Box>
            {visibleRows.length === 0 ? (
              <Alert severity="info" icon={false} variant="outlined">
                {rows.length ? 'По выбранным фильтрам проблем нет.' : 'По выбранным фильтрам нет данных.'}
              </Alert>
            ) : (
              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', minWidth: 0 }}>
                <TableContainer role="region" aria-label="Таблица качества контента" tabIndex={0} sx={{ contain: 'inline-size' }}>
                  <Table size="small" aria-label="Покрытие контентом по животным и возрастам" sx={{
                    display: { xs: 'block', sm: 'table' },
                    minWidth: { xs: 0, lg: 748 },
                    tableLayout: 'fixed',
                    '& th, & td': { px: { xs: 0.75, sm: 1.5 }, overflowWrap: 'anywhere' },
                    '& tbody td': { py: 0.25 },
                    '& tbody': { display: { xs: 'block', sm: 'table-row-group' } },
                    '& thead': { display: { xs: 'none', sm: 'table-header-group' } },
                    '& tbody th[scope="row"]': { gridColumn: '1 / -1' },
                    '& thead th': { bgcolor: 'action.hover', fontWeight: 700, py: 1.25 },
                  }}>
                    <TableHead>
                      <TableRow>
                        <TableCell scope="col" sx={{ width: { xs: '29%', lg: '23%' } }}>Животное</TableCell>
                        <TableCell scope="col" sx={{ ...wideColumn, width: '18%' }}>Зоопарк</TableCell>
                        <TableCell scope="col" sx={{ ...wideColumn, width: '13%' }}>Возраст</TableCell>
                        <TableCell scope="col" sx={{ width: { xs: '24%', lg: '17%' } }}>Активные вопросы</TableCell>
                        <TableCell scope="col" sx={{ width: { xs: '24%', lg: '15%' } }}>Описание</TableCell>
                        <TableCell scope="col">Аудио</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {visibleRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row) => (
                        <CoverageTableRow
                          key={`${row.animal_id}:${row.age_category_id}`}
                          row={row}
                          zoo={zooNames.get(row.zoo_id) ?? String(row.zoo_id)}
                          age={ageNames.get(row.age_category_id) ?? String(row.age_category_id)}
                          metadata={[
                            !zooId && (zooNames.get(row.zoo_id) ?? String(row.zoo_id)),
                            !ageId && (ageNames.get(row.age_category_id) ?? String(row.age_category_id)),
                          ].filter(Boolean).join(' · ')}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                {visibleRows.length > PAGE_SIZE && (
                  <TablePagination
                    component="div"
                    count={visibleRows.length}
                    page={page}
                    rowsPerPage={PAGE_SIZE}
                    rowsPerPageOptions={[PAGE_SIZE]}
                    onPageChange={(_, nextPage) => changeSearch('page', nextPage ? String(nextPage + 1) : '')}
                    labelDisplayedRows={({ from, to, count }) => `${from}–${to} из ${count}`}
                    getItemAriaLabel={(type) => type === 'next' ? 'Следующая страница' : 'Предыдущая страница'}
                  />
                )}
              </Box>
            )}
          </Box>
        )}
      </Stack>
    </Box>
  );
}
