import AddIcon from '@mui/icons-material/Add';
import GpsFixedIcon from '@mui/icons-material/GpsFixed';
import PlaceIcon from '@mui/icons-material/Place';
import RemoveIcon from '@mui/icons-material/Remove';
import SearchIcon from '@mui/icons-material/Search';
import {
  Box,
  CircularProgress,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';

const TILE_SIZE = 256;
const MIN_ZOOM = 2;
const MAX_ZOOM = 18;
const DEFAULT_ZOOM = 12;
const SELECTED_ZOOM = 15;
const MERCATOR_LATITUDE_LIMIT = 85.05112878;
const DEFAULT_CENTER = {
  latitude: 55.030204,
  longitude: 82.92043,
};

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface Point {
  x: number;
  y: number;
}

interface MapSize {
  width: number;
  height: number;
}

interface Tile {
  key: string;
  url: string;
  left: number;
  top: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  centerPoint: Point;
  moved: boolean;
}

interface CoordinateMapInputProps {
  latitudeSource?: string;
  longitudeSource?: string;
  label?: string;
}

interface NominatimSearchResult {
  lat: string;
  lon: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeLongitude(longitude: number) {
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

function parseCoordinate(value: unknown, min: number, max: number) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const coordinate = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(coordinate) || coordinate < min || coordinate > max) {
    return null;
  }

  return coordinate;
}

function projectCoordinate({ latitude, longitude }: Coordinates, zoom: number): Point {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const latitudeRadians = clamp(
    latitude,
    -MERCATOR_LATITUDE_LIMIT,
    MERCATOR_LATITUDE_LIMIT,
  ) * Math.PI / 180;
  const x = ((normalizeLongitude(longitude) + 180) / 360) * worldSize;
  const y = (
    0.5
    - Math.log((1 + Math.sin(latitudeRadians)) / (1 - Math.sin(latitudeRadians))) / (4 * Math.PI)
  ) * worldSize;

  return { x, y };
}

function unprojectPoint(point: Point, zoom: number): Coordinates {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const longitude = normalizeLongitude((point.x / worldSize) * 360 - 180);
  const mercatorY = 0.5 - point.y / worldSize;
  const latitude = 90 - (360 * Math.atan(Math.exp(-mercatorY * 2 * Math.PI))) / Math.PI;

  return {
    latitude: clamp(latitude, -MERCATOR_LATITUDE_LIMIT, MERCATOR_LATITUDE_LIMIT),
    longitude,
  };
}

function roundCoordinate(value: number) {
  return Number(value.toFixed(6));
}

function getTopLeftPoint(center: Coordinates, zoom: number, size: MapSize): Point {
  const centerPoint = projectCoordinate(center, zoom);

  return {
    x: centerPoint.x - size.width / 2,
    y: centerPoint.y - size.height / 2,
  };
}

function getMarkerPoint(
  selected: Coordinates,
  center: Coordinates,
  zoom: number,
  size: MapSize,
): Point {
  const selectedPoint = projectCoordinate(selected, zoom);
  const centerPoint = projectCoordinate(center, zoom);
  const worldSize = TILE_SIZE * 2 ** zoom;
  let markerX = selectedPoint.x;

  if (Math.abs(markerX - centerPoint.x) > worldSize / 2) {
    markerX += markerX < centerPoint.x ? worldSize : -worldSize;
  }

  return {
    x: markerX - centerPoint.x + size.width / 2,
    y: selectedPoint.y - centerPoint.y + size.height / 2,
  };
}

export function CoordinateMapInput({
  latitudeSource = 'latitude',
  longitudeSource = 'longitude',
  label = 'Точка на карте',
}: CoordinateMapInputProps) {
  const { setValue } = useFormContext<Record<string, unknown>>();
  const latitudeValue = useWatch({ name: latitudeSource });
  const longitudeValue = useWatch({ name: longitudeSource });
  const latitude = parseCoordinate(latitudeValue, -90, 90);
  const longitude = parseCoordinate(longitudeValue, -180, 180);
  const selected = latitude === null || longitude === null
    ? null
    : { latitude, longitude };
  const [center, setCenter] = useState<Coordinates>(selected ?? DEFAULT_CENTER);
  const [zoom, setZoom] = useState(selected ? SELECTED_ZOOM : DEFAULT_ZOOM);
  const [size, setSize] = useState<MapSize>({ width: 0, height: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setSearching] = useState(false);
  const [isLocating, setLocating] = useState(false);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!selected) {
      return;
    }

    setCenter({
      latitude: clamp(
        selected.latitude,
        -MERCATOR_LATITUDE_LIMIT,
        MERCATOR_LATITUDE_LIMIT,
      ),
      longitude: normalizeLongitude(selected.longitude),
    });
  }, [selected?.latitude, selected?.longitude]);

  useEffect(() => {
    const node = mapRef.current;
    if (!node) {
      return undefined;
    }

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      setSize({
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    };

    updateSize();
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateSize);

    observer?.observe(node);
    window.addEventListener('resize', updateSize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const topLeftPoint = useMemo(
    () => getTopLeftPoint(center, zoom, size),
    [center, size, zoom],
  );

  const tiles = useMemo<Tile[]>(() => {
    if (size.width === 0 || size.height === 0) {
      return [];
    }

    const maxTileIndex = 2 ** zoom;
    const minTileY = Math.max(0, Math.floor(topLeftPoint.y / TILE_SIZE) - 1);
    const maxTileY = Math.min(
      maxTileIndex - 1,
      Math.floor((topLeftPoint.y + size.height) / TILE_SIZE) + 1,
    );
    const minTileX = Math.floor(topLeftPoint.x / TILE_SIZE) - 1;
    const maxTileX = Math.floor((topLeftPoint.x + size.width) / TILE_SIZE) + 1;
    const nextTiles: Tile[] = [];

    for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
      const wrappedTileX = ((tileX % maxTileIndex) + maxTileIndex) % maxTileIndex;

      for (let tileY = minTileY; tileY <= maxTileY; tileY += 1) {
        nextTiles.push({
          key: `${zoom}:${tileX}:${tileY}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedTileX}/${tileY}.png`,
          left: tileX * TILE_SIZE - topLeftPoint.x,
          top: tileY * TILE_SIZE - topLeftPoint.y,
        });
      }
    }

    return nextTiles;
  }, [size, topLeftPoint, zoom]);

  const markerPoint = selected && size.width > 0 && size.height > 0
    ? getMarkerPoint(selected, center, zoom, size)
    : null;

  const updateCoordinates = (coordinates: Coordinates) => {
    const nextCoordinates = {
      latitude: roundCoordinate(coordinates.latitude),
      longitude: roundCoordinate(coordinates.longitude),
    };

    setValue(latitudeSource, nextCoordinates.latitude, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
    setValue(longitudeSource, nextCoordinates.longitude, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
    setCenter(nextCoordinates);
    setZoom((currentZoom) => Math.max(currentZoom, SELECTED_ZOOM));
    setSearchError(null);
  };

  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query || isSearching) {
      return;
    }

    searchAbortRef.current?.abort();
    const abortController = new AbortController();
    searchAbortRef.current = abortController;
    setSearching(true);
    setSearchError(null);

    try {
      const searchParams = new URLSearchParams({
        q: query,
        format: 'jsonv2',
        limit: '1',
        'accept-language': 'ru',
      });
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?${searchParams.toString()}`,
        { signal: abortController.signal },
      );

      if (!response.ok) {
        throw new Error('search_failed');
      }

      const [result] = await response.json() as NominatimSearchResult[];
      if (!result) {
        setSearchError('Ничего не найдено');
        return;
      }

      const foundLatitude = parseCoordinate(result.lat, -90, 90);
      const foundLongitude = parseCoordinate(result.lon, -180, 180);
      if (foundLatitude === null || foundLongitude === null) {
        setSearchError('Поиск вернул некорректные координаты');
        return;
      }

      updateCoordinates({
        latitude: foundLatitude,
        longitude: foundLongitude,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }

      setSearchError('Не удалось выполнить поиск');
    } finally {
      if (searchAbortRef.current === abortController) {
        searchAbortRef.current = null;
      }
      setSearching(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Геопозиция недоступна в этом браузере');
      return;
    }

    setLocating(true);
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        updateCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setSearchError('Разрешите доступ к геопозиции в браузере');
          return;
        }

        if (error.code === error.TIMEOUT) {
          setSearchError('Не удалось быстро определить геопозицию');
          return;
        }

        setSearchError('Не удалось определить геопозицию');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 30000,
        timeout: 10000,
      },
    );
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      centerPoint: projectCoordinate(center, zoom),
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const dragState = dragRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      dragState.moved = true;
    }

    if (!dragState.moved) {
      return;
    }

    const nextCenter = unprojectPoint({
      x: dragState.centerPoint.x - deltaX,
      y: dragState.centerPoint.y - deltaY,
    }, zoom);

    setCenter(nextCenter);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const dragState = dragRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    dragRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);

    if (dragState.moved) {
      return;
    }

    const node = mapRef.current;
    if (!node) {
      return;
    }

    const rect = node.getBoundingClientRect();
    const clickPoint = {
      x: topLeftPoint.x + event.clientX - rect.left,
      y: topLeftPoint.y + event.clientY - rect.top,
    };

    updateCoordinates(unprojectPoint(clickPoint, zoom));
  };

  const centerOnSelected = () => {
    if (!selected) {
      return;
    }

    setCenter({
      latitude: clamp(
        selected.latitude,
        -MERCATOR_LATITUDE_LIMIT,
        MERCATOR_LATITUDE_LIMIT,
      ),
      longitude: normalizeLongitude(selected.longitude),
    });
    setZoom((currentZoom) => Math.max(currentZoom, SELECTED_ZOOM));
  };

  return (
    <Stack spacing={1} sx={{ width: '100%', my: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={2}
      >
        <Typography variant="subtitle2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {selected
            ? `${selected.latitude.toFixed(6)}, ${selected.longitude.toFixed(6)}`
            : 'Точка не выбрана'}
        </Typography>
      </Stack>
      <TextField
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void handleSearch();
          }
        }}
        placeholder="Найти место или адрес"
        size="small"
        fullWidth
        error={Boolean(searchError)}
        helperText={searchError}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                {isSearching ? (
                  <CircularProgress size={20} />
                ) : (
                  <Tooltip title="Найти">
                    <span>
                      <IconButton
                        aria-label="Найти место"
                        edge="end"
                        disabled={!searchQuery.trim()}
                        onClick={() => void handleSearch()}
                        size="small"
                      >
                        <SearchIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                )}
              </InputAdornment>
            ),
          },
        }}
      />
      <Box
        ref={mapRef}
        role="button"
        aria-label="Выбрать точку на карте"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        sx={{
          position: 'relative',
          width: '100%',
          height: { xs: 280, sm: 340 },
          overflow: 'hidden',
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: '#d7e2e8',
          cursor: dragRef.current?.moved ? 'grabbing' : 'crosshair',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        {tiles.map((tile) => (
          <Box
            key={tile.key}
            component="img"
            src={tile.url}
            alt=""
            draggable={false}
            sx={{
              position: 'absolute',
              left: tile.left,
              top: tile.top,
              width: TILE_SIZE,
              height: TILE_SIZE,
              display: 'block',
              pointerEvents: 'none',
            }}
          />
        ))}

        {markerPoint ? (
          <Box
            sx={{
              position: 'absolute',
              left: markerPoint.x,
              top: markerPoint.y,
              width: 20,
              height: 20,
              transform: 'translate(-50%, -100%)',
              pointerEvents: 'none',
              '&::before': {
                content: '""',
                position: 'absolute',
                left: 3,
                top: 0,
                width: 14,
                height: 14,
                borderRadius: '50% 50% 50% 0',
                transform: 'rotate(-45deg)',
                bgcolor: 'primary.main',
                border: '2px solid #ffffff',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
              },
              '&::after': {
                content: '""',
                position: 'absolute',
                left: 8,
                top: 5,
                width: 4,
                height: 4,
                borderRadius: '50%',
                bgcolor: '#ffffff',
              },
            }}
          />
        ) : null}

        <Stack
          spacing={0.75}
          onPointerDown={(event) => event.stopPropagation()}
          sx={{
            position: 'absolute',
            right: 12,
            top: 12,
          }}
        >
          <Tooltip title="Приблизить">
            <IconButton
              size="small"
              onClick={() => setZoom((currentZoom) => Math.min(currentZoom + 1, MAX_ZOOM))}
              sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
            >
              <AddIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Отдалить">
            <IconButton
              size="small"
              onClick={() => setZoom((currentZoom) => Math.max(currentZoom - 1, MIN_ZOOM))}
              sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
            >
              <RemoveIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="К выбранной точке">
            <span>
              <IconButton
                size="small"
                disabled={!selected}
                onClick={centerOnSelected}
                sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
              >
                <PlaceIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="К моей геопозиции">
            <span>
              <IconButton
                size="small"
                disabled={isLocating}
                onClick={handleUseCurrentLocation}
                sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
              >
                {isLocating ? (
                  <CircularProgress size={18} />
                ) : (
                  <GpsFixedIcon fontSize="small" />
                )}
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Typography
          component="a"
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          variant="caption"
          onPointerDown={(event) => event.stopPropagation()}
          sx={{
            position: 'absolute',
            right: 8,
            bottom: 6,
            px: 0.75,
            py: 0.25,
            borderRadius: 1,
            color: 'text.secondary',
            bgcolor: 'rgba(255, 255, 255, 0.86)',
            textDecoration: 'none',
          }}
        >
          OpenStreetMap
        </Typography>
      </Box>
    </Stack>
  );
}
