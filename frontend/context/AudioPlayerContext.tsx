import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView, type VideoPlayer, type VideoSource } from 'expo-video';

import { getToken } from '@/api/auth';
import { AudioGuide, getAudioGuideStreamUrl } from '@/api/audio';

const UI_TEXT = {
  playbackError: 'Не удалось воспроизвести аудиогид',
  startError: 'Не удалось запустить аудиогид',
};

const PLAY_START_TIMEOUT_MS = 3500;
const PLAY_START_RETRY_MS = 150;
const AUDIO_GUIDE_MIXING_MODE = 'doNotMix';
const IDLE_MIXING_MODE = 'mixWithOthers';

const isLocalFileUri = (uri: string) => /^file:\/\//i.test(uri.trim());

const createAudioGuideSource = (
  guide: AudioGuide,
  animal: AudioGuideAnimalMeta,
  sourceUri: string,
  token: string | null
): VideoSource => {
  if (isLocalFileUri(sourceUri)) {
    return sourceUri;
  }

  return {
    uri: sourceUri,
    contentType: 'progressive',
    headers: token && !guide.audio_filepath
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
    metadata: {
      title: guide.name,
      artist: animal.name,
      artwork: animal.iconUrl ?? undefined,
    },
  };
};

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

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

const wait = (milliseconds: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });

function HiddenAudioSurface({ player }: { player: VideoPlayer }) {
  if (Platform.OS === 'android') {
    return null;
  }

  return (
    <VideoView
      player={player}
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
  const audioPlayer = useVideoPlayer(null);
  const [currentGuide, setCurrentGuide] = useState<AudioGuide | null>(null);
  const [currentAnimal, setCurrentAnimal] = useState<AudioGuideAnimalMeta | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const playRequestIdRef = useRef(0);
  const currentSourceUriRef = useRef<string | null>(null);

  useEffect(() => {
    audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
    audioPlayer.staysActiveInBackground = false;
    audioPlayer.showNowPlayingNotification = false;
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
  }, [audioPlayer]);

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
      const sourceUri = getAudioGuideStreamUrl(guide);
      const sourceHasChanged = currentSourceUriRef.current !== sourceUri;

      audioPlayer.audioMixingMode = AUDIO_GUIDE_MIXING_MODE;
      audioPlayer.staysActiveInBackground = true;
      audioPlayer.showNowPlayingNotification = true;

      if (!isSameGuide || sourceHasChanged) {
        await audioPlayer.replaceAsync(createAudioGuideSource(guide, animal, sourceUri, token));
        audioPlayer.currentTime = 0;
        setCurrentGuide(guide);
        currentSourceUriRef.current = sourceUri;
      }

      setCurrentAnimal(animal);
      const didStart = await startPlayback(requestId);

      if (playRequestIdRef.current === requestId) {
        setIsPlaying(didStart || audioPlayer.playing);

        if (!didStart && !audioPlayer.playing) {
          audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
          audioPlayer.showNowPlayingNotification = false;
          audioPlayer.staysActiveInBackground = false;
          setError(UI_TEXT.startError);
        }
      }
    } catch (playbackError) {
      if (playRequestIdRef.current === requestId) {
        audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
        audioPlayer.showNowPlayingNotification = false;
        audioPlayer.staysActiveInBackground = false;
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
    audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
    audioPlayer.showNowPlayingNotification = false;
    audioPlayer.staysActiveInBackground = false;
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
    audioPlayer.audioMixingMode = AUDIO_GUIDE_MIXING_MODE;
    audioPlayer.staysActiveInBackground = true;
    audioPlayer.showNowPlayingNotification = true;

    startPlayback(requestId)
      .then((didStart) => {
        if (playRequestIdRef.current !== requestId) {
          return;
        }

        setIsPlaying(didStart || audioPlayer.playing);

        if (!didStart && !audioPlayer.playing) {
          audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
          audioPlayer.showNowPlayingNotification = false;
          audioPlayer.staysActiveInBackground = false;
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
        audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
        audioPlayer.showNowPlayingNotification = false;
        audioPlayer.staysActiveInBackground = false;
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
      audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
      audioPlayer.showNowPlayingNotification = false;
      audioPlayer.staysActiveInBackground = false;
      audioPlayer.replace(null, true);
    } catch {
      try {
        audioPlayer.audioMixingMode = IDLE_MIXING_MODE;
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
    currentSourceUriRef.current = null;
    setIsLoading(false);
    setError(null);
  }, [audioPlayer]);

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
      <HiddenAudioSurface player={audioPlayer} />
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
