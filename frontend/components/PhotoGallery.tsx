import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  GestureResponderEvent,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View as NativeView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getCachedImageSource,
  isCachedImageFileReady,
  markCachedImageLoaded,
  prefetchCachedImage,
} from '@/api/media';
import { getObjectPhotoUrl, ObjectPhoto } from '@/api/photos';
import { Text, View } from '@/components/Themed';

interface PhotoGalleryProps {
  photos: ObjectPhoto[];
  height?: number;
  title?: string;
}

const DOUBLE_TAP_ZOOM_SCALE = 2.25;
const PHOTO_VIEWER_OPEN_CROSSFADE_DURATION = 260;

interface TapPoint {
  locationX: number;
  locationY: number;
}

const GalleryCachedImage: React.FC<{ uri: string; width: number; height: number }> = ({
  uri,
  width,
  height,
}) => {
  const initiallyReady = isCachedImageFileReady(uri);
  const fadeOpacity = useRef(new Animated.Value(initiallyReady ? 1 : 0)).current;
  const [loaded, setLoaded] = useState(initiallyReady);
  const [sourceReady, setSourceReady] = useState(initiallyReady);
  const [, setImageSourceVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const ready = isCachedImageFileReady(uri);

    fadeOpacity.stopAnimation();
    fadeOpacity.setValue(ready ? 1 : 0);
    setLoaded(ready);
    setSourceReady(ready);

    prefetchCachedImage(uri)
      .then(() => {
        if (cancelled) {
          return;
        }

        setSourceReady(true);
        setImageSourceVersion((version) => version + 1);
      })
      .catch(() => {
        if (!cancelled) {
          setSourceReady(true);
          setImageSourceVersion((version) => version + 1);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fadeOpacity, uri]);

  const handleLoad = () => {
    markCachedImageLoaded(uri);
    setLoaded(true);
    Animated.timing(fadeOpacity, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
  };

  return (
    <NativeView style={[styles.photo, { width, height }]}>
      {sourceReady ? (
        <Animated.Image
          source={getCachedImageSource(uri)}
          onLoad={handleLoad}
          style={[styles.photoImage, { opacity: fadeOpacity }]}
          resizeMode="cover"
        />
      ) : null}
      {!loaded ? (
        <NativeView pointerEvents="none" style={styles.photoLoader}>
          <ActivityIndicator color="#08B94F" size="small" />
        </NativeView>
      ) : null}
    </NativeView>
  );
};

export const PhotoGallery: React.FC<PhotoGalleryProps> = ({
  photos,
  height = 220,
  title,
}) => {
  const scrollRef = useRef<ScrollView>(null);
  const viewerScrollRef = useRef<ScrollView>(null);
  const zoomScrollRefs = useRef<Record<number, ScrollView | null>>({});
  const initialViewerIndexRef = useRef(0);
  const activeViewerUriRef = useRef<string | null>(null);
  const viewerModalOpacity = useRef(new Animated.Value(0)).current;
  const viewerRevealProgress = useRef(new Animated.Value(0)).current;
  const viewerCrossfadeProgress = useRef(new Animated.Value(0)).current;
  const viewerTouchStartRef = useRef({ x: 0, y: 0, time: 0 });
  const lastTapRef = useRef({ index: -1, time: 0 });
  const [containerWidth, setContainerWidth] = useState(0);
  const [viewerSize, setViewerSize] = useState({ width: 0, height: 0 });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerImageLoaded, setViewerImageLoaded] = useState(false);
  const [viewerImageRendered, setViewerImageRendered] = useState(false);
  const [, setImageSourceVersion] = useState(0);
  const [remoteFallbackUris, setRemoteFallbackUris] = useState<Set<string>>(() => new Set());
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);
  const [viewerZoomScale, setViewerZoomScale] = useState(1);

  const insets = useSafeAreaInsets();
  const viewerLoadingOverlayOpacity = viewerRevealProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const viewerOpeningCoverOpacity = viewerCrossfadeProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const closeViewer = () => {
    Animated.timing(viewerModalOpacity, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true,
    }).start(() => {
      setViewerVisible(false);
      setViewerImageLoaded(false);
      setViewerImageRendered(false);
      viewerCrossfadeProgress.setValue(0);
      setZoomedIndex(null);
      setViewerZoomScale(1);
    });
  };

  const items = useMemo(
    () =>
      photos
        .map((photo) => ({
          photo,
          uri: getObjectPhotoUrl(photo),
        }))
        .filter((item): item is { photo: ObjectPhoto; uri: string } => Boolean(item.uri)),
    [photos]
  );
  const activeViewerUri = items[viewerIndex]?.uri ?? items[initialViewerIndexRef.current]?.uri ?? null;

  const allowRemoteFallback = (uri: string) => {
    setRemoteFallbackUris((currentUris) => {
      if (currentUris.has(uri)) {
        return currentUris;
      }

      const nextUris = new Set(currentUris);
      nextUris.add(uri);
      return nextUris;
    });
  };

  const refreshViewerSource = (uri: string) => {
    prefetchCachedImage(uri)
      .then(() => {
        if (activeViewerUriRef.current !== uri) {
          return;
        }

        if (!isCachedImageFileReady(uri)) {
          allowRemoteFallback(uri);
        }

        setImageSourceVersion((version) => version + 1);
      })
      .catch(() => {
        if (activeViewerUriRef.current === uri) {
          allowRemoteFallback(uri);
          setImageSourceVersion((version) => version + 1);
        }
      });
  };

  useEffect(() => {
    setCurrentIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [items.length]);

  const scrollToIndex = (index: number) => {
    if (!containerWidth) {
      return;
    }

    const nextIndex = Math.max(0, Math.min(index, items.length - 1));
    scrollRef.current?.scrollTo({ x: nextIndex * containerWidth, animated: true });
    setCurrentIndex(nextIndex);
  };

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!containerWidth) {
      return;
    }

    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / containerWidth);
    setCurrentIndex(Math.max(0, Math.min(nextIndex, items.length - 1)));
  };

  const openViewer = (index: number) => {
    const nextUri = items[index]?.uri;
    const loaded = isCachedImageFileReady(nextUri);

    initialViewerIndexRef.current = index;
    activeViewerUriRef.current = nextUri ?? null;
    setViewerIndex(index);
    setViewerImageLoaded(loaded);
    setViewerImageRendered(false);
    viewerRevealProgress.stopAnimation();
    viewerRevealProgress.setValue(loaded ? 1 : 0);
    viewerCrossfadeProgress.stopAnimation();
    viewerCrossfadeProgress.setValue(0);
    setZoomedIndex(null);
    setViewerZoomScale(1);
    if (nextUri) {
      refreshViewerSource(nextUri);
    }
    viewerModalOpacity.stopAnimation();
    viewerModalOpacity.setValue(0);
    setViewerVisible(true);
    requestAnimationFrame(() => {
      Animated.timing(viewerModalOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
    });
  };

  useEffect(() => {
    activeViewerUriRef.current = activeViewerUri;

    if (!activeViewerUri) {
      setViewerImageLoaded(false);
      setViewerImageRendered(false);
      viewerRevealProgress.stopAnimation();
      viewerRevealProgress.setValue(0);
      return;
    }

    const loaded = isCachedImageFileReady(activeViewerUri);
    setViewerImageLoaded(loaded);
    setViewerImageRendered(false);
    viewerRevealProgress.stopAnimation();
    viewerRevealProgress.setValue(loaded ? 1 : 0);
    refreshViewerSource(activeViewerUri);
  }, [activeViewerUri, viewerRevealProgress]);

  useEffect(() => {
    if (!viewerVisible || !viewerSize.width) {
      return;
    }

    requestAnimationFrame(() => {
      viewerScrollRef.current?.scrollTo({
        x: initialViewerIndexRef.current * viewerSize.width,
        animated: false,
      });
      resetZoomScrolls();
    });
  }, [viewerVisible, viewerSize.width]);

  useEffect(() => {
    if (!viewerVisible) {
      viewerCrossfadeProgress.stopAnimation();
      viewerCrossfadeProgress.setValue(0);
      return;
    }

    if (!viewerSize.width || !viewerImageRendered) {
      return;
    }

    Animated.timing(viewerCrossfadeProgress, {
      toValue: 1,
      duration: PHOTO_VIEWER_OPEN_CROSSFADE_DURATION,
      useNativeDriver: true,
    }).start();
  }, [viewerCrossfadeProgress, viewerImageRendered, viewerSize.width, viewerVisible]);

  if (items.length === 0) {
    return null;
  }

  const handleViewerScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!viewerSize.width) {
      return;
    }

    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / viewerSize.width);
    const boundedIndex = Math.max(0, Math.min(nextIndex, items.length - 1));
    const nextUri = items[boundedIndex]?.uri;
    const loaded = isCachedImageFileReady(nextUri);

    setViewerIndex(boundedIndex);
    setViewerImageLoaded(loaded);
    setViewerImageRendered(false);
    viewerRevealProgress.stopAnimation();
    viewerRevealProgress.setValue(loaded ? 1 : 0);
    setZoomedIndex(null);
    setViewerZoomScale(1);
    resetZoomScrolls();
  };

  const handleViewerScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!viewerSize.width) {
      return;
    }

    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / viewerSize.width);
    const boundedIndex = Math.max(0, Math.min(nextIndex, items.length - 1));

    setViewerIndex((previousIndex) =>
      previousIndex === boundedIndex ? previousIndex : boundedIndex
    );
  };

  const handleViewerTouchStart = (event: GestureResponderEvent) => {
    const touch = event.nativeEvent;
    viewerTouchStartRef.current = {
      x: touch.pageX,
      y: touch.pageY,
      time: Date.now(),
    };
  };

  const handleViewerTouchEnd = (event: GestureResponderEvent, index?: number) => {
    const touch = event.nativeEvent;
    const start = viewerTouchStartRef.current;
    const dx = touch.pageX - start.x;
    const dy = touch.pageY - start.y;
    const duration = Date.now() - start.time;
    const isMostlyVertical = Math.abs(dy) > Math.abs(dx) * 1.4;
    const isViewerZoomed = zoomedIndex !== null || viewerZoomScale > 1.01;

    if (!isViewerZoomed && duration < 450 && Math.abs(dy) > 95 && isMostlyVertical) {
      closeViewer();
      return;
    }

    if (index === undefined || Math.abs(dx) > 18 || Math.abs(dy) > 18) {
      return;
    }

    const now = Date.now();
    const lastTap = lastTapRef.current;
    const isDoubleTap = lastTap.index === index && now - lastTap.time < 280;
    const tapPoint = {
      locationX: touch.locationX,
      locationY: touch.locationY,
    };

    if (isDoubleTap) {
      setZoomedIndex((currentZoomedIndex) => {
        const nextZoomedIndex = currentZoomedIndex === index ? null : index;

        if (nextZoomedIndex === null) {
          zoomToScale(index, 1, undefined, true);
          setViewerZoomScale(1);
        } else {
          zoomToScale(index, DOUBLE_TAP_ZOOM_SCALE, tapPoint, true);
          setViewerZoomScale(DOUBLE_TAP_ZOOM_SCALE);
        }

        return nextZoomedIndex;
      });
      lastTapRef.current = { index: -1, time: 0 };
      return;
    }

    lastTapRef.current = { index, time: now };
  };

  const handleZoomScroll = (event: NativeSyntheticEvent<NativeScrollEvent>, index: number) => {
    if (index !== viewerIndex) {
      return;
    }

    const zoomScale = (event.nativeEvent as NativeScrollEvent & { zoomScale?: number }).zoomScale;

    if (typeof zoomScale === 'number') {
      setViewerZoomScale(zoomScale);
      setZoomedIndex(zoomScale > 1.01 ? index : null);
    }
  };

  const resetZoomScroll = (index: number) => {
    zoomScrollRefs.current[index]?.scrollTo({ x: 0, y: 0, animated: false });
    zoomToScale(index, 1, undefined, false);
  };

  const zoomToScale = (
    index: number,
    zoomScale: number,
    tapPoint?: TapPoint,
    animated = true
  ) => {
    const zoomScroll = zoomScrollRefs.current[index];

    if (!zoomScroll || !viewerSize.width || !viewerSize.height) {
      return;
    }

    const responder = zoomScroll.getScrollResponder?.();
    const zoomTo = responder?.scrollResponderZoomTo;

    if (typeof zoomTo === 'function') {
      const rectWidth = viewerSize.width / zoomScale;
      const rectHeight = viewerSize.height / zoomScale;
      const centerX = zoomScale === 1
        ? viewerSize.width / 2
        : tapPoint?.locationX ?? viewerSize.width / 2;
      const centerY = zoomScale === 1
        ? viewerSize.height / 2
        : tapPoint?.locationY ?? viewerSize.height / 2;

      zoomTo.call(responder, {
        x: zoomScale === 1 ? 0 : Math.max(0, centerX - rectWidth / 2),
        y: zoomScale === 1 ? 0 : Math.max(0, centerY - rectHeight / 2),
        width: rectWidth,
        height: rectHeight,
        animated,
      });
      return;
    }

    zoomScroll.setNativeProps?.({ zoomScale });
  };

  const resetZoomScrolls = () => {
    Object.keys(zoomScrollRefs.current).forEach((key) => {
      resetZoomScroll(Number(key));
    });
  };

  const canShowOpeningCover = Boolean(
    activeViewerUri &&
    (isCachedImageFileReady(activeViewerUri) || remoteFallbackUris.has(activeViewerUri))
  );

  return (
    <View
      style={styles.gallery}
      onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
    >
      {title ? <Text style={styles.title}>{title}</Text> : null}

      <View style={[styles.frame, { height }]}>
        {containerWidth > 0 ? (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            scrollEventThrottle={16}
          >
            {items.map((item, index) => (
              <TouchableOpacity
                key={`${item.photo.id ?? item.uri}-${index}`}
                activeOpacity={0.9}
                onPress={() => openViewer(index)}
              >
                <GalleryCachedImage uri={item.uri} width={containerWidth} height={height} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {items.length > 1 ? (
          <>
            <TouchableOpacity
              style={[styles.navButton, styles.prevButton]}
              onPress={() => scrollToIndex(currentIndex - 1)}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.navButton, styles.nextButton]}
              onPress={() => scrollToIndex(currentIndex + 1)}
              activeOpacity={0.8}
            >
              <Ionicons name="chevron-forward" size={24} color="#fff" />
            </TouchableOpacity>
            <View style={styles.counter}>
              <Text style={styles.counterText}>
                {currentIndex + 1}/{items.length}
              </Text>
            </View>
          </>
        ) : null}
      </View>

      <Modal
        visible={viewerVisible}
        transparent
        animationType="none"
        onRequestClose={closeViewer}
      >
        <Animated.View
          style={[styles.viewer, { opacity: viewerModalOpacity }]}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setViewerSize((currentSize) =>
              currentSize.width === width && currentSize.height === height
                ? currentSize
                : { width, height }
            );
          }}
          onTouchStart={handleViewerTouchStart}
          onTouchEnd={handleViewerTouchEnd}
        >
          <View
            style={[
              styles.viewerTopBar,
              {
                height: insets.top + 58,
                paddingTop: insets.top,
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.viewerCloseButton, { top: insets.top + 8 }]}
              onPress={closeViewer}
              activeOpacity={0.8}
            >
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.viewerCounter}>
              {viewerIndex + 1}/{items.length}
            </Text>
          </View>

          <Animated.View style={styles.viewerStage}>
            <ScrollView
              ref={viewerScrollRef}
              horizontal
              pagingEnabled
              snapToInterval={viewerSize.width || undefined}
              snapToAlignment="start"
              decelerationRate="fast"
              disableIntervalMomentum
              scrollEnabled={zoomedIndex === null && viewerZoomScale <= 1.01}
              showsHorizontalScrollIndicator={false}
              onScroll={handleViewerScroll}
              onMomentumScrollEnd={handleViewerScrollEnd}
              scrollEventThrottle={16}
            >
              {viewerSize.width > 0 ? items.map((item, index) => (
                <ScrollView
                  key={`viewer-${item.photo.id ?? item.uri}-${index}`}
                  ref={(ref) => {
                    zoomScrollRefs.current[index] = ref;
                  }}
                  style={{ width: viewerSize.width, height: viewerSize.height }}
                  contentContainerStyle={styles.zoomContent}
                  onTouchStart={handleViewerTouchStart}
                  onTouchEnd={(event) => handleViewerTouchEnd(event, index)}
                  onScroll={(event) => handleZoomScroll(event, index)}
                  scrollEventThrottle={16}
                  maximumZoomScale={4}
                  minimumZoomScale={1}
                  showsVerticalScrollIndicator={false}
                  showsHorizontalScrollIndicator={false}
                  bouncesZoom
                  centerContent
                >
                  {isCachedImageFileReady(item.uri) || remoteFallbackUris.has(item.uri) ? (
                    <Image
                      source={getCachedImageSource(item.uri)}
                      onLoad={() => {
                        markCachedImageLoaded(item.uri);

                        if (index === viewerIndex) {
                          setViewerImageRendered(true);
                          setViewerImageLoaded(true);
                          Animated.timing(viewerRevealProgress, {
                            toValue: 1,
                            duration: 220,
                            useNativeDriver: true,
                          }).start();
                        }
                      }}
                      style={[
                        styles.viewerPhoto,
                        { width: viewerSize.width, height: viewerSize.height },
                      ]}
                      resizeMode="contain"
                    />
                  ) : null}
                </ScrollView>
              )) : null}
            </ScrollView>
          </Animated.View>
          {activeViewerUri && canShowOpeningCover ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.viewerOpeningCover,
                { opacity: viewerOpeningCoverOpacity },
              ]}
            >
              <Animated.Image
                source={getCachedImageSource(activeViewerUri)}
                style={styles.viewerOpeningCoverImage}
                resizeMode="contain"
              />
            </Animated.View>
          ) : null}
          {activeViewerUri && !canShowOpeningCover ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.viewerLoadingOverlay,
                { opacity: viewerLoadingOverlayOpacity },
              ]}
            >
              {!viewerImageLoaded ? (
                <ActivityIndicator color="#fff" size="large" />
              ) : null}
            </Animated.View>
          ) : null}
        </Animated.View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  gallery: {
    backgroundColor: 'transparent',
    marginBottom: 18,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 10,
  },
  frame: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#eef2f3',
  },
  photo: {
    backgroundColor: '#eef2f3',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoLoader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eef2f3',
  },
  navButton: {
    position: 'absolute',
    top: '50%',
    width: 38,
    height: 38,
    marginTop: -19,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  prevButton: {
    left: 10,
  },
  nextButton: {
    right: 10,
  },
  counter: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  counterText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  viewer: {
    flex: 1,
    backgroundColor: '#000',
  },
  viewerStage: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
    backgroundColor: '#000',
  },
  viewerOpeningCover: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
    backgroundColor: '#000',
  },
  viewerOpeningCoverImage: {
    width: '100%',
    height: '100%',
  },
  viewerTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 3,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  viewerCloseButton: {
    position: 'absolute',
    left: 12,
    width: 42,
    height: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  viewerCounter: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  zoomContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  viewerPhoto: {
    backgroundColor: '#000',
  },
  viewerLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
    alignItems: 'center',
    backgroundColor: 'transparent',
    justifyContent: 'center',
  },
});
