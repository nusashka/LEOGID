import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View as NativeView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, View } from '@/components/Themed';

export interface PhotoViewerItem {
  id?: number | string;
  uri: string;
}

interface PhotoViewerModalProps {
  visible: boolean;
  items: PhotoViewerItem[];
  initialIndex?: number;
  onClose: () => void;
  controlsVisible?: boolean;
  onIndexChange?: (index: number) => void;
}

interface TapPoint {
  locationX: number;
  locationY: number;
}

const DOUBLE_TAP_ZOOM_SCALE = 2.25;
const ANDROID_MAX_ZOOM_SCALE = 4;
const ANDROID_ANIMATION_DURATION = 150;
const ANDROID_PINCH_OUT_DEADZONE = 0.93;

export const PhotoViewerOverlay: React.FC<PhotoViewerModalProps> = ({
  visible,
  items,
  initialIndex = 0,
  onClose,
  controlsVisible = true,
  onIndexChange,
}) => {
  const viewerScrollRef = useRef<ScrollView>(null);
  const zoomScrollRefs = useRef<Record<number, ScrollView | null>>({});
  const initialViewerIndexRef = useRef(initialIndex);
  const viewerTouchStartRef = useRef({ x: 0, y: 0, time: 0 });
  const lastTapRef = useRef({ index: -1, time: 0 });
  const [viewerSize, setViewerSize] = useState({ width: 0, height: 0 });
  const [viewerIndex, setViewerIndex] = useState(initialIndex);
  const [viewerStartIndex, setViewerStartIndex] = useState(initialIndex);
  const [zoomedIndex, setZoomedIndex] = useState<number | null>(null);
  const [viewerZoomScale, setViewerZoomScale] = useState(1);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) {
      return;
    }

    const boundedIndex = Math.max(0, Math.min(initialIndex, items.length - 1));
    initialViewerIndexRef.current = boundedIndex;
    setViewerIndex(boundedIndex);
    setViewerStartIndex(boundedIndex);
    setZoomedIndex(null);
    setViewerZoomScale(1);
    onIndexChange?.(boundedIndex);
  }, [initialIndex, items.length, visible]);

  useEffect(() => {
    if (!visible || !viewerSize.width) {
      return;
    }

    requestAnimationFrame(() => {
      viewerScrollRef.current?.scrollTo({
        x: initialViewerIndexRef.current * viewerSize.width,
        animated: false,
      });
      resetZoomScrolls();
    });
  }, [viewerSize.width, visible]);

  const closeViewer = () => {
    setZoomedIndex(null);
    setViewerZoomScale(1);
    onClose();
  };

  const handleViewerScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!viewerSize.width) {
      return;
    }

    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / viewerSize.width);
    const boundedIndex = Math.max(0, Math.min(nextIndex, items.length - 1));

    setViewerIndex(boundedIndex);
    onIndexChange?.(boundedIndex);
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
    const zoomTo = Platform.OS === 'ios' ? responder?.scrollResponderZoomTo : null;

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

    if (Platform.OS === 'ios') {
      zoomScroll.setNativeProps?.({ zoomScale });
    }
  };

  const resetZoomScrolls = () => {
    Object.keys(zoomScrollRefs.current).forEach((key) => {
      resetZoomScroll(Number(key));
    });
  };

  if (!visible || items.length === 0) {
    return null;
  }

  return (
    <NativeView
      style={styles.viewer}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setViewerSize((currentSize) =>
          currentSize.width === width && currentSize.height === height
            ? currentSize
            : { width, height }
        );
      }}
      {...(Platform.OS === 'ios'
        ? {
            onTouchStart: handleViewerTouchStart,
            onTouchEnd: handleViewerTouchEnd,
          }
        : {})}
    >
      <View
        pointerEvents={controlsVisible ? 'auto' : 'none'}
        style={[
          styles.viewerTopBar,
          !controlsVisible && styles.viewerChromeHidden,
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

      {Platform.OS === 'android' ? (
        <AndroidPhotoViewer
          key={`android-viewer-${visible ? 'open' : 'closed'}-${viewerStartIndex}`}
          closeViewer={closeViewer}
          initialIndex={viewerStartIndex}
          items={items}
          onIndexChange={onIndexChange}
          setViewerIndex={setViewerIndex}
          viewerIndex={viewerIndex}
          viewerSize={viewerSize}
        />
      ) : (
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
              key={`viewer-${item.id ?? item.uri}-${index}`}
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
              <Image
                source={{ uri: item.uri }}
                style={[
                  styles.viewerPhoto,
                  { width: viewerSize.width, height: viewerSize.height },
                ]}
                resizeMode="contain"
              />
            </ScrollView>
          )) : null}
        </ScrollView>
      )}
    </NativeView>
  );
};

export const PhotoViewerModal: React.FC<PhotoViewerModalProps> = (props) => {
  if (!props.visible || props.items.length === 0) {
    return null;
  }

  return (
    <Modal
      visible={props.visible}
      transparent={false}
      animationType="fade"
      onRequestClose={props.onClose}
    >
      <PhotoViewerOverlay {...props} />
    </Modal>
  );
};

interface AndroidPhotoViewerProps {
  closeViewer: () => void;
  initialIndex: number;
  items: PhotoViewerItem[];
  onIndexChange?: (index: number) => void;
  setViewerIndex: React.Dispatch<React.SetStateAction<number>>;
  viewerIndex: number;
  viewerSize: {
    width: number;
    height: number;
  };
}

const AndroidPhotoViewer: React.FC<AndroidPhotoViewerProps> = ({
  closeViewer,
  initialIndex,
  items,
  onIndexChange,
  setViewerIndex,
  viewerIndex,
  viewerSize,
}) => {
  const [androidIndex, setAndroidIndex] = useState(initialIndex);
  const trackTranslateX = useSharedValue(-initialIndex * viewerSize.width);
  const pageTranslateY = useSharedValue(0);
  const pageOpacity = useSharedValue(1);
  const scale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const startPanX = useSharedValue(0);
  const startPanY = useSharedValue(0);
  const startScale = useSharedValue(1);

  useLayoutEffect(() => {
    setAndroidIndex(initialIndex);
    setViewerIndex(initialIndex);
    trackTranslateX.value = -initialIndex * viewerSize.width;
    pageTranslateY.value = 0;
    pageOpacity.value = 1;
    scale.value = 1;
    panX.value = 0;
    panY.value = 0;
  }, [initialIndex, pageOpacity, pageTranslateY, panX, panY, scale, setViewerIndex, trackTranslateX, viewerSize.height, viewerSize.width]);

  useLayoutEffect(() => {
    trackTranslateX.value = -androidIndex * viewerSize.width;
    pageTranslateY.value = 0;
    pageOpacity.value = 1;
    scale.value = 1;
    panX.value = 0;
    panY.value = 0;
  }, [androidIndex, pageOpacity, pageTranslateY, panX, panY, scale, trackTranslateX, viewerSize.width]);

  const resetZoom = () => {
    'worklet';
    scale.value = withTiming(1, { duration: ANDROID_ANIMATION_DURATION });
    panX.value = withTiming(0, { duration: ANDROID_ANIMATION_DURATION });
    panY.value = withTiming(0, { duration: ANDROID_ANIMATION_DURATION });
  };

  const changeIndex = (nextIndex: number) => {
    setAndroidIndex(nextIndex);
    setViewerIndex(nextIndex);
    onIndexChange?.(nextIndex);
  };

  const dismiss = () => {
    closeViewer();
  };

  const pan = Gesture.Pan()
    .averageTouches(true)
    .maxPointers(1)
    .minDistance(1)
    .onBegin(() => {
      startPanX.value = panX.value;
      startPanY.value = panY.value;
    })
    .onUpdate((event) => {
      if (event.numberOfPointers > 1) {
        return;
      }

      if (scale.value > 1.01) {
        panX.value = startPanX.value + event.translationX;
        panY.value = startPanY.value + event.translationY;
        return;
      }

      const mostlyVertical = Math.abs(event.translationY) > Math.abs(event.translationX) * 1.2;

      if (mostlyVertical) {
        pageTranslateY.value = event.translationY;
        pageOpacity.value = Math.max(
          0.25,
          1 - Math.abs(event.translationY) / Math.max(viewerSize.height, 1)
        );
      } else {
        trackTranslateX.value = -androidIndex * viewerSize.width + event.translationX;
      }
    })
    .onEnd((event) => {
      if (event.numberOfPointers > 1) {
        return;
      }

      if (scale.value > 1.01) {
        return;
      }

      const mostlyVertical = Math.abs(event.translationY) > Math.abs(event.translationX) * 1.35;
      const mostlyHorizontal = Math.abs(event.translationX) > Math.abs(event.translationY) * 1.15;

      if (mostlyVertical && Math.abs(event.translationY) > 95) {
        const targetY = event.translationY < 0 ? -viewerSize.height : viewerSize.height;

        pageTranslateY.value = withTiming(targetY, { duration: ANDROID_ANIMATION_DURATION });
        pageOpacity.value = withTiming(0, { duration: ANDROID_ANIMATION_DURATION }, (finished) => {
          if (finished) {
            runOnJS(dismiss)();
          }
        });
        return;
      }

      if (mostlyHorizontal && Math.abs(event.translationX) > 60) {
        const direction = event.translationX < 0 ? 1 : -1;
        const nextIndex = Math.max(0, Math.min(androidIndex + direction, items.length - 1));

        if (nextIndex === androidIndex) {
          trackTranslateX.value = withTiming(
            -androidIndex * viewerSize.width,
            { duration: ANDROID_ANIMATION_DURATION }
          );
          return;
        }

        trackTranslateX.value = withTiming(
          -nextIndex * viewerSize.width,
          { duration: ANDROID_ANIMATION_DURATION },
          (finished) => {
            if (finished) {
              pageTranslateY.value = 0;
              pageOpacity.value = 1;
              scale.value = 1;
              panX.value = 0;
              panY.value = 0;
              runOnJS(changeIndex)(nextIndex);
            }
          }
        );
        return;
      }

      trackTranslateX.value = withTiming(
        -androidIndex * viewerSize.width,
        { duration: ANDROID_ANIMATION_DURATION }
      );
      pageTranslateY.value = withTiming(0, { duration: ANDROID_ANIMATION_DURATION });
      pageOpacity.value = withTiming(1, { duration: ANDROID_ANIMATION_DURATION });
    });

  const pinch = Gesture.Pinch()
    .onBegin(() => {
      startScale.value = scale.value;
    })
    .onUpdate((event) => {
      const pinchScale = event.scale < 1 && event.scale > ANDROID_PINCH_OUT_DEADZONE
        ? 1
        : event.scale;

      scale.value = Math.max(
        1,
        Math.min(ANDROID_MAX_ZOOM_SCALE, startScale.value * pinchScale)
      );
    })
    .onEnd(() => {
      if (scale.value < 1.001) {
        resetZoom();
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDistance(18)
    .maxDuration(240)
    .maxDelay(280)
    .onEnd((event) => {
      if (scale.value > 1.01) {
        resetZoom();
        return;
      }

      const targetScale = DOUBLE_TAP_ZOOM_SCALE;
      const tapOffsetX = event.x - viewerSize.width / 2;
      const tapOffsetY = event.y - viewerSize.height / 2;

      panX.value = withTiming(-tapOffsetX * (targetScale - 1), {
        duration: ANDROID_ANIMATION_DURATION,
      });
      panY.value = withTiming(-tapOffsetY * (targetScale - 1), {
        duration: ANDROID_ANIMATION_DURATION,
      });
      scale.value = withTiming(DOUBLE_TAP_ZOOM_SCALE, {
        duration: ANDROID_ANIMATION_DURATION,
      });
    });

  const gestures = Gesture.Simultaneous(pinch, pan, doubleTap);

  const trackStyle = useAnimatedStyle(() => ({
    opacity: pageOpacity.value,
    transform: [
      { translateX: trackTranslateX.value },
      { translateY: pageTranslateY.value },
    ],
  }));

  const currentPhotoStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: panX.value },
      { translateY: panY.value },
      { scale: scale.value },
    ],
  }));

  if (!viewerSize.width || !items[androidIndex]) {
    return <NativeView style={styles.androidViewerStage} />;
  }

  return (
    <GestureHandlerRootView style={styles.androidGestureRoot}>
      <GestureDetector gesture={gestures}>
        <NativeView style={styles.androidViewerStage}>
          <Reanimated.View
            style={[
              styles.androidViewerTrack,
              {
                width: viewerSize.width * items.length,
                height: viewerSize.height,
              },
              trackStyle,
            ]}
          >
            {items.map((item, index) => (
              <NativeView
                key={`${item.id ?? item.uri}-${index}`}
                style={[
                  styles.androidViewerPage,
                  {
                    width: viewerSize.width,
                    height: viewerSize.height,
                  },
                ]}
              >
                <Reanimated.Image
                  source={{ uri: item.uri }}
                  style={[
                    styles.androidViewerImage,
                    {
                      width: viewerSize.width,
                      height: viewerSize.height,
                    },
                    index === androidIndex ? currentPhotoStyle : null,
                  ]}
                  resizeMode="contain"
                />
              </NativeView>
            ))}
          </Reanimated.View>
        </NativeView>
      </GestureDetector>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  viewer: {
    flex: 1,
    backgroundColor: '#000',
  },
  androidViewerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  androidGestureRoot: {
    flex: 1,
    backgroundColor: '#000',
  },
  androidViewerImage: {
    position: 'absolute',
    backgroundColor: '#000',
  },
  androidViewerTrack: {
    flexDirection: 'row',
    backgroundColor: '#000',
  },
  androidViewerPage: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  viewerTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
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
  viewerChromeHidden: {
    opacity: 0,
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
});
