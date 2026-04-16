import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet } from 'react-native';
import { createVideoPlayer, VideoView } from 'expo-video';

import { getToken } from '@/api/auth';
import { AudioGuide, getAudioGuideStreamUrl } from '@/api/audio';

const UI_TEXT = {
  playbackError: '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0432\u043e\u0441\u043f\u0440\u043e\u0438\u0437\u0432\u0435\u0441\u0442\u0438 \u0430\u0443\u0434\u0438\u043e\u0433\u0438\u0434',
  startError: '\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u043f\u0443\u0441\u0442\u0438\u0442\u044c \u0430\u0443\u0434\u0438\u043e\u0433\u0438\u0434',
};

const PLAY_START_TIMEOUT_MS = 3500;
const PLAY_START_RETRY_MS = 150;

export interface AudioGuideAnimalMeta {
  id: number;
  name: string;
  iconUrl?: string | null;
}

interface AudioPlayerContextValue {
  currentGuide: AudioGuide | null;
  currentAnimal: AudioGuideAnimalMeta | null;
  isPlaying: boolean;
  isLoading: boolean;
  duration: number;
  position: number;
  error: string | null;
  playGuide: (guide: AudioGuide, animal: AudioGuideAnimalMeta) => Promise<void>;
  pause: () => void;
  resume: () => void;
  togglePlayback: () => void;
  stop: () => void;
  seekBy: (seconds: number) => void;
  isCurrentGuide: (guideId: number) => boolean;
}

const audioPlayer = createVideoPlayer(null);
const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

const wait = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

function HiddenAudioSurface() {
  return (
    <VideoView
      player={audioPlayer}
      nativeControls={false}
      contentFit="contain"
      style={styles.hiddenVideo}
    />
  );
}

export function AudioPlayerProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [currentGuide, setCurrentGuide] = useState<AudioGuide | null>(null);
  const [currentAnimal, setCurrentAnimal] = useState<AudioGuideAnimalMeta | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const playRequestIdRef = useRef(0);

  useEffect(() => {
    audioPlayer.audioMixingMode = 'doNotMix';
    audioPlayer.staysActiveInBackground = true;
    audioPlayer.showNowPlayingNotification = true;
    audioPlayer.preservesPitch = true;
    audioPlayer.keepScreenOnWhilePlaying = false;
    audioPlayer.timeUpdateEventInterval = 0;

    const syncState = () => {
      const nextDuration = Number.isFinite(audioPlayer.duration) ? audioPlayer.duration : 0;
      const nextPosition = Number.isFinite(audioPlayer.currentTime) ? audioPlayer.currentTime : 0;

      setIsPlaying(audioPlayer.playing);
      setIsLoading(audioPlayer.status === 'loading');
      setDuration(nextDuration);
      setPosition(Math.min(nextPosition, nextDuration || nextPosition));

      if (audioPlayer.status === 'error') {
        setError(UI_TEXT.playbackError);
      }
    };

    syncState();

    const interval = setInterval(syncState, 400);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const startPlayback = async (requestId: number) => {
    const startedAt = Date.now();

    while (playRequestIdRef.current === requestId) {
      if (audioPlayer.status === 'error') {
        throw new Error(UI_TEXT.playbackError);
      }

      audioPlayer.play();

      if (audioPlayer.playing) {
        return true;
      }

      if (Date.now() - startedAt >= PLAY_START_TIMEOUT_MS) {
        return false;
      }

      await wait(PLAY_START_RETRY_MS);
    }

    return false;
  };

  const playGuide = async (guide: AudioGuide, animal: AudioGuideAnimalMeta) => {
    const requestId = playRequestIdRef.current + 1;
    playRequestIdRef.current = requestId;

    try {
      setError(null);
      setIsLoading(true);

      const token = await getToken();
      const isSameGuide = currentGuide?.id === guide.id;

      if (!isSameGuide) {
        audioPlayer.staysActiveInBackground = true;
        audioPlayer.showNowPlayingNotification = true;
        await audioPlayer.replaceAsync({
          uri: getAudioGuideStreamUrl(guide.id),
          contentType: 'progressive',
          headers: token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : undefined,
          metadata: {
            title: guide.name,
            artist: animal.name,
            artwork: animal.iconUrl ?? undefined,
          },
        });
        audioPlayer.currentTime = 0;
        setCurrentGuide(guide);
      }

      setCurrentAnimal(animal);
      const didStart = await startPlayback(requestId);

      if (playRequestIdRef.current === requestId) {
        setIsPlaying(didStart || audioPlayer.playing);

        if (!didStart && !audioPlayer.playing) {
          setError(UI_TEXT.startError);
        }
      }
    } catch (playbackError) {
      if (playRequestIdRef.current === requestId) {
        setError(
          playbackError instanceof Error
            ? playbackError.message
            : UI_TEXT.startError
        );
        setIsPlaying(false);
      }
    } finally {
      if (playRequestIdRef.current === requestId) {
        setIsLoading(false);
      }
    }
  };

  const pause = () => {
    playRequestIdRef.current += 1;
    audioPlayer.pause();
    setIsPlaying(false);
  };

  const resume = () => {
    if (!currentGuide) {
      return;
    }

    const requestId = playRequestIdRef.current + 1;
    playRequestIdRef.current = requestId;
    setError(null);
    setIsLoading(true);

    startPlayback(requestId)
      .then((didStart) => {
        if (playRequestIdRef.current !== requestId) {
          return;
        }

        setIsPlaying(didStart || audioPlayer.playing);

        if (!didStart && !audioPlayer.playing) {
          setError(UI_TEXT.startError);
        }
      })
      .catch((playbackError) => {
        if (playRequestIdRef.current !== requestId) {
          return;
        }

        setError(
          playbackError instanceof Error
            ? playbackError.message
            : UI_TEXT.startError
        );
        setIsPlaying(false);
      })
      .finally(() => {
        if (playRequestIdRef.current === requestId) {
          setIsLoading(false);
        }
      });
  };

  const togglePlayback = () => {
    if (!currentGuide) {
      return;
    }

    if (audioPlayer.playing) {
      pause();
      return;
    }

    resume();
  };

  const stop = useCallback(() => {
    playRequestIdRef.current += 1;
    try {
      audioPlayer.pause();
      audioPlayer.currentTime = 0;
      audioPlayer.showNowPlayingNotification = false;
      audioPlayer.staysActiveInBackground = false;
      audioPlayer.replace(null, true);
    } catch {
      try {
        audioPlayer.showNowPlayingNotification = false;
        audioPlayer.staysActiveInBackground = false;
        audioPlayer.replace(null, true);
      } catch {
      }
    }
    setIsPlaying(false);
    setPosition(0);
    setDuration(0);
    setCurrentGuide(null);
    setCurrentAnimal(null);
    setIsLoading(false);
    setError(null);
  }, []);

  const seekBy = (seconds: number) => {
    if (!currentGuide) {
      return;
    }

    const nextPosition = Math.max(
      0,
      Math.min(audioPlayer.currentTime + seconds, audioPlayer.duration || Number.MAX_SAFE_INTEGER)
    );

    audioPlayer.currentTime = nextPosition;
    setPosition(nextPosition);
  };

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      currentGuide,
      currentAnimal,
      isPlaying,
      isLoading,
      duration,
      position,
      error,
      playGuide,
      pause,
      resume,
      togglePlayback,
      stop,
      seekBy,
      isCurrentGuide: (guideId: number) => currentGuide?.id === guideId,
    }),
    [currentGuide, currentAnimal, isPlaying, isLoading, duration, position, error]
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
      <HiddenAudioSurface />
    </AudioPlayerContext.Provider>
  );
}

export function useAudioPlayer() {
  const context = useContext(AudioPlayerContext);

  if (!context) {
    throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  }

  return context;
}

const styles = StyleSheet.create({
  hiddenVideo: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    pointerEvents: 'none',
  },
});
