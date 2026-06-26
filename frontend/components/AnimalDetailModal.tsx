import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View as NativeView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AudioGuide, fetchAnimalAudioGuides } from '@/api/audio';
import { getUploadUrl, isDirectMediaUri } from '@/api/media';
import { fetchAnimalCharacteristics, AnimalCharacteristicValue } from '@/api/characteristics';
import { fetchAnimalDescription } from '@/api/description';
import { fetchObjectPhotos, getObjectPhotoUrl, ObjectPhoto } from '@/api/photos';
import { fetchAnimalQuizzes } from '@/api/quiz';
import { fetchCurrentAgeCategoryId } from '@/api/user';
import { PhotoViewerItem, PhotoViewerOverlay } from '@/components/PhotoViewerModal';
import { Text } from '@/components/Themed';
import { API_URL } from '@/constants/Config';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { useFavorites } from '@/context/FavoritesContext';
import { Animal } from '@/types/animal';
import type { Quiz } from '@/types/quiz';
import { getCachedAnimalPackage } from '@/utils/offlineAnimalCache';

interface AnimalDetailContentProps {
  animal: Animal;
  onClose: () => void;
}

const UI_TEXT = {
  noData: 'Н/Д',
  descriptionLoading: 'Загружаем описание...',
  audioLoading: 'Подбираем аудиогид...',
  listenAudio: 'Слушать аудиогид',
  characteristics: 'Характеристики',
  characteristicsLoading: 'Загружаем характеристики...',
  quizzes: 'Викторины',
  quizzesLoading: 'Загружаем викторины...',
  favoritesError: 'Не удалось обновить избранное',
};

const SHEET_RADIUS = 30;
const HERO_OVERLAP = 28;
const STRONG_DOWN_TRANSLATION = 170;
const STRONG_DOWN_VELOCITY = 1250;
const PHOTO_VIEWER_OPEN_DURATION = 300;
const PHOTO_VIEWER_CLOSE_DURATION = 240;

const clampValue = (value: number, min: number, max: number) => {
  'worklet';
  return Math.min(Math.max(value, min), max);
};

const getNearestSnapPoint = (value: number, snapPoints: number[]) => {
  'worklet';

  let nearestPoint = snapPoints[0];
  let nearestDistance = Math.abs(value - nearestPoint);

  for (let index = 1; index < snapPoints.length; index += 1) {
    const distance = Math.abs(value - snapPoints[index]);

    if (distance < nearestDistance) {
      nearestPoint = snapPoints[index];
      nearestDistance = distance;
    }
  }

  return nearestPoint;
};

const getAnimalIconUrl = (filename: string | null) => {
  return getUploadUrl(filename, 'animal_icons');
};

const encodeAssetPath = (path: string) =>
  path
    .split('/')
    .map((pathPart) => encodeURIComponent(pathPart))
    .join('/');

const getQuizIconUrl = (quiz: Pick<Quiz, 'icon_filepath' | 'icon_url'>) => {
  const rawIconUrl = quiz.icon_url?.trim();

  if (rawIconUrl) {
    if (isDirectMediaUri(rawIconUrl)) {
      return rawIconUrl;
    }

    const normalizedUrl = rawIconUrl.startsWith('/') ? rawIconUrl : `/${rawIconUrl}`;
    const uploadsIndex = normalizedUrl.indexOf('/uploads/');

    if (uploadsIndex >= 0) {
      return `${API_URL}${encodeAssetPath(normalizedUrl.slice(uploadsIndex))}`;
    }

    const iconsIndex = normalizedUrl.indexOf('/quiz_icons/');

    if (iconsIndex >= 0) {
      return `${API_URL}/uploads${encodeAssetPath(normalizedUrl.slice(iconsIndex))}`;
    }
  }

  const rawFilepath = quiz.icon_filepath?.trim();

  if (!rawFilepath) {
    return null;
  }

  if (isDirectMediaUri(rawFilepath)) {
    return rawFilepath;
  }

  const filepath = rawFilepath.replace(/^\/+/, '');

  if (filepath.startsWith('uploads/')) {
    return `${API_URL}/${encodeAssetPath(filepath)}`;
  }

  if (filepath.startsWith('quiz_icons/')) {
    return `${API_URL}/uploads/${encodeAssetPath(filepath)}`;
  }

  return `${API_URL}/uploads/quiz_icons/${encodeAssetPath(filepath)}`;
};

const getQuizQuestionCountText = (count?: number) => {
  if (!count || count < 1) {
    return 'Вопросы скоро появятся';
  }

  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;

  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
    return `${count} вопросов`;
  }

  if (lastDigit === 1) {
    return `${count} вопрос`;
  }

  if (lastDigit >= 2 && lastDigit <= 4) {
    return `${count} вопроса`;
  }

  return `${count} вопросов`;
};

const getCharacteristicIconUrl = (
  iconUrl: string | null,
  iconFilepath: string | null
) => {
  const rawIconUrl = iconUrl?.trim();

  if (rawIconUrl) {
    if (isDirectMediaUri(rawIconUrl)) {
      return rawIconUrl;
    }

    const normalizedUrl = rawIconUrl.startsWith('/') ? rawIconUrl : `/${rawIconUrl}`;
    const uploadsIndex = normalizedUrl.indexOf('/uploads/');

    if (uploadsIndex >= 0) {
      return `${API_URL}${encodeAssetPath(normalizedUrl.slice(uploadsIndex))}`;
    }

    const iconsIndex = normalizedUrl.indexOf('/characteristic_icons/');

    if (iconsIndex >= 0) {
      return `${API_URL}/uploads${encodeAssetPath(normalizedUrl.slice(iconsIndex))}`;
    }
  }

  const rawFilepath = iconFilepath?.trim();

  if (!rawFilepath) {
    return null;
  }

  if (isDirectMediaUri(rawFilepath)) {
    return rawFilepath;
  }

  const filepath = rawFilepath.replace(/^\/+/, '');

  if (filepath.startsWith('uploads/')) {
    return `${API_URL}/${encodeAssetPath(filepath)}`;
  }

  if (filepath.startsWith('characteristic_icons/')) {
    return `${API_URL}/uploads/${encodeAssetPath(filepath)}`;
  }

  return `${API_URL}/uploads/characteristic_icons/${encodeAssetPath(filepath)}`;
};

const getKindName = (kind: Animal['kind']) => {
  if (!kind) {
    return UI_TEXT.noData;
  }

  return typeof kind === 'object' ? kind.name : String(kind);
};

const springConfig = {
  damping: 28,
  stiffness: 240,
  mass: 0.9,
};

interface ImageSize {
  width: number;
  height: number;
}

const getContainedImageFrame = (
  imageSize: ImageSize,
  viewportWidth: number,
  viewportHeight: number
) => {
  if (
    imageSize.width <= 0 ||
    imageSize.height <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return {
      x: 0,
      y: 0,
      width: viewportWidth,
      height: viewportHeight,
    };
  }

  const imageRatio = imageSize.width / imageSize.height;
  const viewportRatio = viewportWidth / viewportHeight;

  if (imageRatio > viewportRatio) {
    const targetHeight = viewportWidth / imageRatio;

    return {
      x: 0,
      y: (viewportHeight - targetHeight) / 2,
      width: viewportWidth,
      height: targetHeight,
    };
  }

  const targetWidth = viewportHeight * imageRatio;

  return {
    x: (viewportWidth - targetWidth) / 2,
    y: 0,
    width: targetWidth,
    height: viewportHeight,
  };
};

export const AnimalDetailContent: React.FC<AnimalDetailContentProps> = ({
  animal,
  onClose,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const heroScrollRef = useRef<ScrollView>(null);
  const imageSizeCacheRef = useRef<Record<string, ImageSize>>({});
  const transitionRequestRef = useRef(0);
  const { addFavorite, removeFavorite, isFavorite, isGuest } = useFavorites();
  const {
    currentGuide,
    isPlaying,
    isLoading,
    error,
    playGuide,
    togglePlayback,
    isCurrentGuide,
  } = useAudioPlayer();

  const minSheetTop = Math.max(insets.top + 92, 112);
  const maxSheetTop = Math.max(minSheetTop + 160, height - Math.max(232, insets.bottom + 222));
  const restingSheetTop = clampValue(height * 0.41, minSheetTop + 124, maxSheetTop - 44);

  const sheetTop = useSharedValue(restingSheetTop);
  const dragStartTop = useSharedValue(restingSheetTop);
  const viewerOpenRequested = useSharedValue(false);
  const viewerTransitionProgress = useSharedValue(0);
  const viewerSourceHeight = useSharedValue(restingSheetTop + HERO_OVERLAP);
  const viewerTargetX = useSharedValue(0);
  const viewerTargetY = useSharedValue(0);
  const viewerTargetWidth = useSharedValue(width);
  const viewerTargetHeight = useSharedValue(height);

  const [fullDescription, setFullDescription] = useState<string | null>(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);
  const [audioGuides, setAudioGuides] = useState<AudioGuide[]>([]);
  const [audioGuidesLoading, setAudioGuidesLoading] = useState(false);
  const [photos, setPhotos] = useState<ObjectPhoto[]>([]);
  const [characteristics, setCharacteristics] = useState<AnimalCharacteristicValue[]>([]);
  const [characteristicsLoading, setCharacteristicsLoading] = useState(false);
  const [animalQuizzes, setAnimalQuizzes] = useState<Quiz[]>([]);
  const [animalQuizzesLoading, setAnimalQuizzesLoading] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [photoViewerInteractive, setPhotoViewerInteractive] = useState(false);
  const [photoViewerClosing, setPhotoViewerClosing] = useState(false);
  const [photoViewerInitialIndex, setPhotoViewerInitialIndex] = useState(0);
  const [photoViewerCurrentIndex, setPhotoViewerCurrentIndex] = useState(0);

  useEffect(() => {
    setPhotoViewerVisible(false);
    setPhotoViewerInteractive(false);
    setPhotoViewerClosing(false);
    viewerTransitionProgress.value = 0;
    sheetTop.value = withTiming(restingSheetTop, { duration: 180 });
  }, [animal.id, restingSheetTop, sheetTop, viewerTransitionProgress]);

  useEffect(() => {
    let isActive = true;

    const loadAnimalContent = async () => {
      const setContentLoading = (loading: boolean) => {
        setDescriptionLoading(loading);
        setAudioGuidesLoading(loading);
        setCharacteristicsLoading(loading);
        setAnimalQuizzesLoading(loading);
      };

      const applyContent = (
        descriptionText: string | null,
        guides: AudioGuide[],
        animalPhotos: ObjectPhoto[],
        animalCharacteristics: AnimalCharacteristicValue[],
        quizzes: Quiz[]
      ) => {
        setFullDescription(descriptionText);
        setAudioGuides(guides.filter((guide) => Boolean(guide?.audio_filepath)));
        setPhotos(animalPhotos);
        setCharacteristics(animalCharacteristics);
        setAnimalQuizzes(quizzes);
      };

      setDescriptionLoading(true);
      setAudioGuidesLoading(true);
      setCharacteristicsLoading(true);
      setAnimalQuizzesLoading(true);
      setFullDescription(null);
      setAudioGuides([]);
      setPhotos([]);
      setCharacteristics([]);
      setAnimalQuizzes([]);
      setPhotoIndex(0);

      let hasCachedContent = false;

      const cachedPackage = await getCachedAnimalPackage(animal.id).catch(() => null);

      if (cachedPackage && isActive) {
        hasCachedContent = true;
        applyContent(
          cachedPackage.description?.text ?? null,
          cachedPackage.audioGuides,
          cachedPackage.photos,
          cachedPackage.characteristics,
          cachedPackage.quizzes
        );
        setContentLoading(false);
        return;
      }

      try {
        const [
          descriptionResult,
          guidesResult,
          photosResult,
          characteristicsResult,
          quizzesResult,
        ] = await Promise.allSettled([
          fetchAnimalDescription(animal.id),
          fetchAnimalAudioGuides(animal.id),
          fetchObjectPhotos('animal', animal.id),
          fetchAnimalCharacteristics(animal.id),
          fetchCurrentAgeCategoryId()
            .then((ageCategoryId) => fetchAnimalQuizzes(animal.id, ageCategoryId)),
        ]);
        const hasFreshContent = [
          descriptionResult,
          guidesResult,
          photosResult,
          characteristicsResult,
          quizzesResult,
        ].some((result) => result.status === 'fulfilled');

        if (isActive && hasFreshContent) {
          applyContent(
            descriptionResult.status === 'fulfilled'
              ? descriptionResult.value?.text ?? null
              : cachedPackage?.description?.text ?? null,
            guidesResult.status === 'fulfilled'
              ? guidesResult.value
              : cachedPackage?.audioGuides ?? [],
            photosResult.status === 'fulfilled'
              ? photosResult.value
              : cachedPackage?.photos ?? [],
            characteristicsResult.status === 'fulfilled'
              ? characteristicsResult.value
              : cachedPackage?.characteristics ?? [],
            quizzesResult.status === 'fulfilled'
              ? quizzesResult.value
              : cachedPackage?.quizzes ?? []
          );
        } else if (isActive && !hasCachedContent) {
          applyContent(null, [], [], [], []);
        }
      } finally {
        if (isActive) {
          setContentLoading(false);
        }
      }
    };

    loadAnimalContent();

    return () => {
      isActive = false;
    };
  }, [animal]);

  const animalIconUrl = getAnimalIconUrl(animal?.icon_filepath ?? null);
  const kindName = getKindName(animal?.kind);
  const descriptionText = fullDescription ?? animal?.description_short ?? null;
  const primaryGuide = audioGuides[0] ?? null;
  const favorite = animal ? isFavorite(animal.id) : false;

  const photoItems = useMemo<PhotoViewerItem[]>(
    () => photos.reduce<PhotoViewerItem[]>((items, photo) => {
      const uri = getObjectPhotoUrl(photo);

      if (uri) {
        items.push({
          id: photo.id,
          uri,
        });
      }

      return items;
    }, []),
    [photos]
  );

  const fallbackHeroUri = photoItems[0]?.uri ?? animalIconUrl;
  const hasPhotoItems = photoItems.length > 0;
  const viewerItems = useMemo<PhotoViewerItem[]>(() => {
    if (photoItems.length > 0) {
      return photoItems;
    }

    if (animalIconUrl) {
      return [
        {
          id: `animal-icon-${animal?.id ?? 'fallback'}`,
          uri: animalIconUrl,
        },
      ];
    }

    return [];
  }, [animal?.id, animalIconUrl, photoItems]);
  const hasViewerItems = viewerItems.length > 0;
  const transitionPhotoUri =
    viewerItems[photoViewerCurrentIndex]?.uri ??
    viewerItems[photoViewerInitialIndex]?.uri ??
    null;
  const guideIsCurrent = primaryGuide ? currentGuide?.id === primaryGuide.id : false;
  const guideIsPlaying = Boolean(primaryGuide && guideIsCurrent && isPlaying && !isLoading);
  const guideIsBusy = audioGuidesLoading || Boolean(primaryGuide && guideIsCurrent && isLoading);

  useEffect(() => {
    viewerItems.forEach((item) => {
      if (imageSizeCacheRef.current[item.uri]) {
        return;
      }

      Image.getSize(
        item.uri,
        (imageWidth, imageHeight) => {
          imageSizeCacheRef.current[item.uri] = {
            width: imageWidth,
            height: imageHeight,
          };
        },
        () => {
          imageSizeCacheRef.current[item.uri] = { width, height };
        }
      );
    });
  }, [height, viewerItems, width]);

  const setTransitionTargetFrame = (imageSize: ImageSize) => {
    const targetFrame = getContainedImageFrame(imageSize, width, height);

    viewerTargetX.value = targetFrame.x;
    viewerTargetY.value = targetFrame.y;
    viewerTargetWidth.value = targetFrame.width;
    viewerTargetHeight.value = targetFrame.height;
  };

  const resolveImageSize = (
    uri: string,
    onResolve: (imageSize: ImageSize) => void
  ) => {
    const cachedSize = imageSizeCacheRef.current[uri];

    if (cachedSize) {
      onResolve(cachedSize);
      return;
    }

    Image.getSize(
      uri,
      (imageWidth, imageHeight) => {
        const imageSize = {
          width: imageWidth,
          height: imageHeight,
        };

        imageSizeCacheRef.current[uri] = imageSize;
        onResolve(imageSize);
      },
      () => {
        const imageSize = { width, height };

        imageSizeCacheRef.current[uri] = imageSize;
        onResolve(imageSize);
      }
    );
  };

  const openPhotoViewer = (index: number, sourceSheetTop = sheetTop.value) => {
    if (!hasViewerItems) {
      return;
    }

    const boundedIndex = Math.max(0, Math.min(index, viewerItems.length - 1));
    const uri = viewerItems[boundedIndex]?.uri;

    if (!uri) {
      return;
    }

    const requestId = transitionRequestRef.current + 1;
    transitionRequestRef.current = requestId;
    setPhotoViewerInitialIndex(boundedIndex);
    setPhotoViewerCurrentIndex(boundedIndex);
    setPhotoViewerInteractive(false);
    setPhotoViewerClosing(false);
    viewerSourceHeight.value = clampValue(sourceSheetTop + HERO_OVERLAP, 1, height);
    viewerTransitionProgress.value = 0;
    setPhotoViewerVisible(true);

    resolveImageSize(uri, (imageSize) => {
      if (transitionRequestRef.current !== requestId) {
        return;
      }

      setTransitionTargetFrame(imageSize);
      viewerTransitionProgress.value = withTiming(
        1,
        { duration: PHOTO_VIEWER_OPEN_DURATION },
        (finished) => {
          if (finished) {
            runOnJS(setPhotoViewerInteractive)(true);
          }
        }
      );
    });
  };

  const closePhotoViewer = () => {
    if (!transitionPhotoUri) {
      sheetTop.value = withTiming(restingSheetTop, { duration: PHOTO_VIEWER_CLOSE_DURATION });
      setPhotoViewerVisible(false);
      return;
    }

    const requestId = transitionRequestRef.current + 1;
    transitionRequestRef.current = requestId;

    resolveImageSize(transitionPhotoUri, (imageSize) => {
      if (transitionRequestRef.current !== requestId) {
        return;
      }

      sheetTop.value = withTiming(restingSheetTop, { duration: PHOTO_VIEWER_CLOSE_DURATION });
      viewerSourceHeight.value = clampValue(restingSheetTop + HERO_OVERLAP, 1, height);
      setTransitionTargetFrame(imageSize);
      viewerTransitionProgress.value = 1;
      setPhotoViewerClosing(true);
      setPhotoViewerInteractive(false);
      viewerTransitionProgress.value = withTiming(
        0,
        { duration: PHOTO_VIEWER_CLOSE_DURATION },
        (finished) => {
          if (finished) {
            sheetTop.value = restingSheetTop;
            runOnJS(setPhotoViewerVisible)(false);
            runOnJS(setPhotoViewerClosing)(false);
          }
        }
      );
    });
  };

  const handlePhotoViewerIndexChange = (nextIndex: number) => {
    setPhotoViewerCurrentIndex(nextIndex);

    if (photoItems.length > 0) {
      setPhotoIndex(nextIndex);
      heroScrollRef.current?.scrollTo({
        x: nextIndex * width,
        animated: false,
      });
    }
  };

  const handleHeroScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
    setPhotoIndex(Math.max(0, Math.min(nextIndex, photoItems.length - 1)));
  };

  const handleToggleFavorite = async () => {
    if (!animal) return;

    const success = favorite
      ? await removeFavorite(animal.id)
      : await addFavorite(animal);

    if (!success) {
      Alert.alert('Ошибка', UI_TEXT.favoritesError);
    }
  };

  const handleGuidePress = async () => {
    if (!animal || !primaryGuide || guideIsBusy) {
      return;
    }

    if (isCurrentGuide(primaryGuide.id)) {
      if (guideIsPlaying) {
        togglePlayback();
        return;
      }

      await playGuide(primaryGuide, {
        id: animal.id,
        name: animal.name,
        iconUrl: animalIconUrl,
      });
      return;
    }

    await playGuide(primaryGuide, {
      id: animal.id,
      name: animal.name,
      iconUrl: animalIconUrl,
    });
  };

  const handleQuizPress = (quizId: number) => {
    router.push({
      pathname: '/quiz/[id]',
      params: { id: quizId.toString() },
    });
  };

  const sheetPan = Gesture.Pan()
    .averageTouches(true)
    .onBegin(() => {
      dragStartTop.value = sheetTop.value;
      viewerOpenRequested.value = false;
    })
    .onUpdate((event) => {
      const nextTop = clampValue(
        dragStartTop.value + event.translationY,
        minSheetTop,
        maxSheetTop
      );
      const strongDownSwipe =
        event.translationY > STRONG_DOWN_TRANSLATION ||
        event.velocityY > STRONG_DOWN_VELOCITY;

      if (strongDownSwipe && hasViewerItems && !viewerOpenRequested.value) {
        viewerOpenRequested.value = true;
        sheetTop.value = nextTop;
        runOnJS(openPhotoViewer)(photoIndex, nextTop);
        return;
      }

      sheetTop.value = nextTop;
    })
    .onEnd((event) => {
      if (viewerOpenRequested.value) {
        return;
      }

      const strongDownSwipe =
        event.translationY > STRONG_DOWN_TRANSLATION ||
        event.velocityY > STRONG_DOWN_VELOCITY;

      if (strongDownSwipe && hasViewerItems) {
        runOnJS(openPhotoViewer)(photoIndex, sheetTop.value);
        return;
      }

      const projectedTop = clampValue(
        sheetTop.value + event.velocityY * 0.08,
        minSheetTop,
        restingSheetTop
      );
      const snapPoint = getNearestSnapPoint(projectedTop, [
        minSheetTop,
        restingSheetTop,
      ]);

      sheetTop.value = withSpring(snapPoint, springConfig);
    });

  const heroAnimatedStyle = useAnimatedStyle(() => ({
    height: sheetTop.value + HERO_OVERLAP,
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    top: sheetTop.value,
  }));

  const viewerBackdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: viewerTransitionProgress.value,
  }));

  const viewerTransitionPhotoAnimatedStyle = useAnimatedStyle(() => {
    const sourceHeight = clampValue(viewerSourceHeight.value, 1, height);
    const progress = viewerTransitionProgress.value;

    return {
      left: viewerTargetX.value * progress,
      top: viewerTargetY.value * progress,
      width: width + (viewerTargetWidth.value - width) * progress,
      height: sourceHeight + (viewerTargetHeight.value - sourceHeight) * progress,
    };
  });

  if (!animal) {
    return null;
  }

  return (
    <>
      <StatusBar style="light" />
      <NativeView style={styles.screen}>
        <BottomGreenGradient />

        <Reanimated.View
          style={[
            styles.hero,
            heroAnimatedStyle,
            photoViewerVisible && styles.heroHidden,
          ]}
        >
          {hasPhotoItems ? (
            <ScrollView
              ref={heroScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleHeroScrollEnd}
              scrollEventThrottle={16}
              style={styles.heroScroller}
            >
              {photoItems.map((item, index) => (
                <Pressable
                  key={`${item.id ?? item.uri}-${index}`}
                  onPress={() => openPhotoViewer(index)}
                  style={[styles.heroPressable, { width }]}
                >
                  <Image
                    source={{ uri: item.uri }}
                    style={styles.heroImage}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </ScrollView>
          ) : fallbackHeroUri ? (
            <Pressable
              onPress={() => openPhotoViewer(0)}
              style={[styles.heroPressable, { width }]}
            >
              <Image
                source={{ uri: fallbackHeroUri }}
                style={styles.heroImage}
                resizeMode="cover"
              />
            </Pressable>
          ) : (
            <NativeView style={styles.heroFallback}>
              <Ionicons name="paw" size={84} color="rgba(255,255,255,0.42)" />
            </NativeView>
          )}
        </Reanimated.View>

        <NativeView
          pointerEvents="box-none"
          style={[
            styles.topButtons,
            {
              paddingTop: insets.top + 12,
            },
          ]}
        >
          <GlassIconButton
            accessibilityLabel="Назад"
            iconName="chevron-back"
            onPress={onClose}
          />
          {!isGuest ? (
            <GlassIconButton
              accessibilityLabel={favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
              iconName={favorite ? 'heart' : 'heart-outline'}
              onPress={handleToggleFavorite}
            />
          ) : null}
        </NativeView>

        <Reanimated.View style={[styles.sheet, sheetAnimatedStyle]}>
          <GestureDetector gesture={sheetPan}>
            <NativeView style={styles.sheetGrabArea}>
              <NativeView style={styles.sheetHandle} />
              <NativeView style={styles.titleBlock}>
                <Text style={styles.title} numberOfLines={2}>
                  {animal.name}
                </Text>
                <Text style={styles.kind} numberOfLines={1}>
                  {kindName}
                </Text>
              </NativeView>
            </NativeView>
          </GestureDetector>

          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={[
              styles.sheetScrollContent,
              {
                paddingBottom: insets.bottom + 126,
              },
            ]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <AudioGuideButton
              disabled={!primaryGuide || guideIsBusy}
              loading={guideIsBusy}
              playing={guideIsPlaying}
              onPress={handleGuidePress}
            />

            {guideIsCurrent && error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : null}

            <NativeView style={styles.descriptionBlock}>
              {descriptionLoading ? (
                <Text style={styles.description}>{UI_TEXT.descriptionLoading}</Text>
              ) : descriptionText ? (
                <Text style={styles.description}>{descriptionText}</Text>
              ) : null}
            </NativeView>

            {characteristicsLoading || characteristics.length > 0 ? (
              <NativeView style={styles.characteristicsBlock}>
                <Text style={styles.sectionTitle}>{UI_TEXT.characteristics}</Text>
                {characteristicsLoading ? (
                  <Text style={styles.helperText}>{UI_TEXT.characteristicsLoading}</Text>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.characteristicsList}
                  >
                    {characteristics.map((item) => (
                      <CharacteristicCard key={item.id} item={item} />
                    ))}
                  </ScrollView>
                )}
              </NativeView>
            ) : null}

            {animalQuizzesLoading || animalQuizzes.length > 0 ? (
              <NativeView style={styles.quizzesBlock}>
                <Text style={styles.sectionTitle}>{UI_TEXT.quizzes}</Text>
                {animalQuizzesLoading ? (
                  <Text style={styles.helperText}>{UI_TEXT.quizzesLoading}</Text>
                ) : (
                  <NativeView style={styles.quizList}>
                    {animalQuizzes.map((quiz) => (
                      <AnimalQuizCard
                        key={quiz.id}
                        quiz={quiz}
                        onPress={() => handleQuizPress(quiz.id)}
                      />
                    ))}
                  </NativeView>
                )}
              </NativeView>
            ) : null}
          </ScrollView>
        </Reanimated.View>

        {photoViewerVisible ? (
          <NativeView
            style={[
              styles.viewerOverlayHost,
              photoViewerClosing && styles.viewerOverlayHostClosing,
            ]}
          >
            <Reanimated.View
              pointerEvents="none"
              style={[styles.viewerOverlayBackdrop, viewerBackdropAnimatedStyle]}
            />
            <Reanimated.View
              pointerEvents={photoViewerInteractive ? 'auto' : 'none'}
              style={[
                styles.viewerContent,
                !photoViewerInteractive && styles.viewerContentHidden,
              ]}
            >
              <PhotoViewerOverlay
                visible={photoViewerVisible}
                items={viewerItems}
                initialIndex={photoViewerInitialIndex}
                onClose={closePhotoViewer}
                controlsVisible={photoViewerInteractive}
                onIndexChange={handlePhotoViewerIndexChange}
              />
            </Reanimated.View>
            {!photoViewerInteractive && transitionPhotoUri ? (
              <Reanimated.Image
                source={{ uri: transitionPhotoUri }}
                resizeMode="cover"
                style={[styles.viewerTransitionPhoto, viewerTransitionPhotoAnimatedStyle]}
              />
            ) : null}
          </NativeView>
        ) : null}
      </NativeView>
    </>
  );
};

interface GlassIconButtonProps {
  accessibilityLabel: string;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}

const GlassIconButton: React.FC<GlassIconButtonProps> = ({
  accessibilityLabel,
  iconName,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel}
    android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: true }}
    onPress={onPress}
    style={({ pressed }) => [
      styles.glassButton,
      Platform.OS === 'ios' && styles.glassButtonIos,
      pressed && styles.glassButtonPressed,
    ]}
  >
    <Ionicons name={iconName} size={31} color="#fff" />
  </Pressable>
);

interface AudioGuideButtonProps {
  disabled: boolean;
  loading: boolean;
  playing: boolean;
  onPress: () => void;
}

const AudioGuideButton: React.FC<AudioGuideButtonProps> = ({
  disabled,
  loading,
  playing,
  onPress,
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.audioButton,
      disabled && styles.audioButtonDisabled,
      pressed && !disabled && styles.audioButtonPressed,
    ]}
  >
    {loading ? (
      <ActivityIndicator color="#fff" size="small" />
    ) : (
      <>
        <Text style={styles.audioButtonText}>{UI_TEXT.listenAudio}</Text>
        <Ionicons name={playing ? 'pause' : 'play'} size={18} color="#fff" />
      </>
    )}
  </Pressable>
);

const CharacteristicCard: React.FC<{ item: AnimalCharacteristicValue }> = ({ item }) => {
  const unit = item.characteristic.unit ? ` ${item.characteristic.unit}` : '';
  const iconUri = getCharacteristicIconUrl(
    item.characteristic.icon_url,
    item.characteristic.icon_filepath
  );

  return (
    <NativeView style={styles.characteristicCard}>
      <NativeView style={styles.characteristicIconSlot}>
        {iconUri ? (
          <Image
            source={{ uri: iconUri }}
            style={styles.characteristicIcon}
            resizeMode="contain"
          />
        ) : (
          <Ionicons name="stats-chart-outline" size={36} color="#8c9590" />
        )}
      </NativeView>
      <Text style={styles.characteristicName} numberOfLines={2}>
        {item.characteristic.name}
      </Text>
      <Text style={styles.characteristicValue} numberOfLines={1}>
        {item.value}{unit}
      </Text>
    </NativeView>
  );
};

const AnimalQuizCard: React.FC<{ quiz: Quiz; onPress: () => void }> = ({ quiz, onPress }) => {
  const iconUri = getQuizIconUrl(quiz);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.quizCard,
        pressed && styles.quizCardPressed,
      ]}
    >
      <NativeView style={styles.quizIconSlot}>
        {iconUri ? (
          <Image
            source={{ uri: iconUri }}
            style={styles.quizIcon}
            resizeMode="cover"
          />
        ) : (
          <Ionicons name="help-circle-outline" size={25} color="#08B94F" />
        )}
      </NativeView>
      <NativeView style={styles.quizContent}>
        <Text style={styles.quizTitle} numberOfLines={2}>
          {quiz.title}
        </Text>
        {quiz.description ? (
          <Text style={styles.quizDescription} numberOfLines={2}>
            {quiz.description}
          </Text>
        ) : null}
        <Text style={styles.quizMeta} numberOfLines={1}>
          {getQuizQuestionCountText(quiz.total_questions)}
        </Text>
      </NativeView>
      <NativeView style={styles.quizAction}>
        <Ionicons name="play" size={15} color="#fff" />
      </NativeView>
    </Pressable>
  );
};

const BottomGreenGradient = () => (
  <NativeView pointerEvents="none" style={styles.bottomGradient}>
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="animal-bottom-gradient" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="0.55" stopColor="#dff8e8" stopOpacity="0.64" />
          <Stop offset="1" stopColor="#b8f6cf" stopOpacity="0.9" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#animal-bottom-gradient)" />
    </Svg>
  </NativeView>
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#07110d',
    overflow: 'hidden',
  },
  viewerOverlayHost: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    elevation: 30,
    backgroundColor: 'transparent',
  },
  viewerOverlayHostClosing: {
    zIndex: 2,
    elevation: 8,
  },
  viewerOverlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  viewerContent: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  viewerContentHidden: {
    opacity: 0,
  },
  viewerTransitionPhoto: {
    position: 'absolute',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 220,
    zIndex: 1,
  },
  hero: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
    overflow: 'hidden',
    backgroundColor: '#111',
  },
  heroHidden: {
    opacity: 0,
  },
  heroScroller: {
    flex: 1,
  },
  heroPressable: {
    height: '100%',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1d1b',
  },
  topButtons: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  glassButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16,20,18,0.44)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.58)',
  },
  glassButtonIos: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  glassButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: -120,
    zIndex: 3,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    backgroundColor: '#fff',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 16,
  },
  sheetGrabArea: {
    paddingTop: 14,
    paddingHorizontal: 15,
    paddingBottom: 8,
    backgroundColor: '#fff',
  },
  sheetHandle: {
    width: 36,
    height: 3,
    borderRadius: 2,
    alignSelf: 'center',
    backgroundColor: '#c9c9c9',
    marginBottom: 16,
  },
  titleBlock: {
    backgroundColor: '#fff',
  },
  title: {
    color: '#111',
    fontSize: 25,
    lineHeight: 31,
    fontFamily: 'SNPro-Bold',
  },
  kind: {
    marginTop: 2,
    color: '#8a9199',
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'SNPro-SemiBold',
  },
  sheetScroll: {
    flex: 1,
    backgroundColor: '#fff',
  },
  sheetScrollContent: {
    paddingHorizontal: 15,
    paddingTop: 12,
  },
  audioButton: {
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: '#08B94F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 22,
  },
  audioButtonPressed: {
    backgroundColor: '#06a947',
    transform: [{ scale: 0.992 }],
  },
  audioButtonDisabled: {
    backgroundColor: '#9bdcab',
  },
  audioButtonText: {
    color: '#fff',
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'SNPro-Bold',
  },
  helperText: {
    marginTop: 9,
    color: '#98a0a8',
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    marginTop: 9,
    color: '#d04747',
    fontSize: 13,
    lineHeight: 18,
  },
  descriptionBlock: {
    marginTop: 20,
  },
  description: {
    color: '#111',
    fontSize: 15,
    lineHeight: 22,
    fontFamily: 'SNPro-SemiBold',
  },
  characteristicsBlock: {
    marginTop: 24,
  },
  quizzesBlock: {
    marginTop: 24,
  },
  sectionTitle: {
    color: '#111',
    fontSize: 18,
    lineHeight: 23,
    fontFamily: 'SNPro-Bold',
    marginBottom: 12,
  },
  characteristicsList: {
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 1,
    paddingRight: 15,
  },
  characteristicCard: {
    width: 128,
    aspectRatio: 1,
    borderRadius: 22,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.08)',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2.5,
    elevation: 2,
  },
  characteristicIconSlot: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  characteristicIcon: {
    width: 42,
    height: 42,
  },
  characteristicValue: {
    color: '#111',
    fontSize: 18,
    lineHeight: 22,
    fontFamily: 'SNPro-Bold',
    includeFontPadding: false,
  },
  characteristicName: {
    marginBottom: 2,
    color: '#8a908d',
    fontSize: 14,
    lineHeight: 16,
    fontFamily: 'SNPro-Medium',
    includeFontPadding: false,
  },
  quizList: {
    gap: 10,
  },
  quizCard: {
    minHeight: 96,
    borderRadius: 18,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  quizCardPressed: {
    backgroundColor: '#f8f9fa',
    transform: [{ scale: 0.992 }],
  },
  quizIconSlot: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f7ed',
    overflow: 'hidden',
  },
  quizIcon: {
    width: '100%',
    height: '100%',
  },
  quizContent: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'transparent',
  },
  quizTitle: {
    color: '#111',
    fontSize: 15,
    lineHeight: 19,
    fontFamily: 'SNPro-Bold',
  },
  quizDescription: {
    marginTop: 4,
    color: '#69736d',
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'SNPro-Regular',
  },
  quizMeta: {
    marginTop: 6,
    color: '#08A84A',
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'SNPro-SemiBold',
  },
  quizAction: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#08B94F',
  },
});
