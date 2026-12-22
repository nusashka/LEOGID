import React, { useCallback, useEffect, useState } from 'react';
import {
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    View,
    Text,
    Image,
    StatusBar,
    Platform,
    AppState,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useRouter } from 'expo-router';
import { guestLogin, saveGuestAuthData } from '@/api/auth';
import { useLoading } from '@/context/LoadingContext';
import { fetchAgeCategories, type AgeCategory } from '@/api/classifiers';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { AgeCategorySelectionModal } from '@/components/AgeCategorySelectionModal';
import { OfflineVisitLink } from '@/components/OfflineVisitLink';

const waitForNextFrame = () =>
    new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
    });

export default function WelcomeScreen() {
    const router = useRouter();
    const [guestLoading, setGuestLoading] = useState(false);
    const [ageCategoryId, setAgeCategoryId] = useState<number | null>(null);
    const [agePickerVisible, setAgePickerVisible] = useState(false);
    const [ageCategories, setAgeCategories] = useState<AgeCategory[]>([]);
    const [ageCategoriesLoading, setAgeCategoriesLoading] = useState(true);
    const [ageCategoriesError, setAgeCategoriesError] = useState<string | null>(null);
    const { showLoading, hideLoading } = useLoading();
    const { stop: stopAudioPlayer } = useAudioPlayer();

    useEffect(() => {
        stopAudioPlayer();
        hideLoading();
    }, [hideLoading, stopAudioPlayer]);

    const loadAgeCategories = useCallback(async () => {
        setAgeCategoriesLoading(true);
        setAgeCategoriesError(null);
        try {
            const categories = await fetchAgeCategories();
            setAgeCategories(categories);
        } catch (error) {
            setAgeCategoriesError(
                error instanceof Error ? error.message : 'Не удалось загрузить возрастные категории'
            );
        } finally {
            setAgeCategoriesLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAgeCategories();
    }, [loadAgeCategories]);

    const player = useVideoPlayer(require('../assets/video/welcome.mp4'), p => {
        p.audioMixingMode = 'mixWithOthers';
        p.loop = true;
        p.muted = true;
        p.volume = 0;
        p.keepScreenOnWhilePlaying = false;
        p.showNowPlayingNotification = false;
        p.staysActiveInBackground = false;
        p.play();
    });

    useEffect(() => {
        const resumeMutedVideo = () => {
            player.audioMixingMode = 'mixWithOthers';
            player.muted = true;
            player.volume = 0;
            player.play();
        };

        const subscription = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                resumeMutedVideo();
            }
        });

        return () => {
            subscription.remove();
        };
    }, [player]);

    const confirmGuestLogin = async () => {
        if (ageCategoriesLoading) {
            return;
        }
        if (ageCategoriesError) {
            return;
        }
        if (ageCategoryId == null) {
            return;
        }

        setGuestLoading(true);
        try {
            const response = await guestLogin({ age_category_id: ageCategoryId });
            await saveGuestAuthData(response.guest_token, ageCategoryId);
            showLoading();
            await waitForNextFrame();
            setAgePickerVisible(false);
            await waitForNextFrame();
            router.replace('/select-zoo');
        } catch (error) {
            setGuestLoading(false);
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти как гость');
        }
    };

    const closeAgePicker = () => {
        setAgePickerVisible(false);
    };

    return (
        <View style={styles.container}>
            <VideoView
                player={player}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
                nativeControls={false}
                surfaceType={Platform.OS === 'android' ? 'textureView' : undefined}
            />

            <StatusBar barStyle="dark-content" />

            <View style={styles.logoContainer}>
                <Image
                    source={require('../assets/images/leogid_logo.png')}
                    style={styles.logoImage}
                    resizeMode="contain"
                />
            </View>

            <View style={styles.videoContainer} />


            <View style={styles.bottomSection}>
                <OfflineVisitLink />
                <TouchableOpacity
                    style={styles.loginButton}
                    onPress={() => router.push('/login')}
                    activeOpacity={0.8}
                >
                    <Text style={styles.loginButtonText}>Войти в аккаунт</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.guestButton, guestLoading && styles.guestButtonDisabled]}
                    onPress={() => {
                        if (ageCategoriesError) {
                            loadAgeCategories();
                        }
                        setAgePickerVisible(true);
                    }}
                    disabled={guestLoading}
                    activeOpacity={0.8}
                >
                    {guestLoading ? (
                        <ActivityIndicator color="#333" />
                    ) : (
                        <Text style={styles.guestButtonText}>Войти как гость</Text>
                    )}
                </TouchableOpacity>

                <View style={styles.registerRow}>
                    <Text style={styles.registerHint}>Нет аккаунта?  </Text>
                    <TouchableOpacity onPress={() => router.push('/register')}>
                        <Text style={styles.registerLink}>Зарегистрироваться</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <AgeCategorySelectionModal
                visible={agePickerVisible}
                categories={ageCategories}
                selectedId={ageCategoryId}
                loading={ageCategoriesLoading}
                error={ageCategoriesError}
                submitting={guestLoading}
                closeAnimationDisabled={guestLoading}
                onSelect={setAgeCategoryId}
                onConfirm={confirmGuestLogin}
                onRequestClose={closeAgePicker}
                onRetry={loadAgeCategories}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 60,
    },
    logoContainer: {
        alignItems: 'center',
        marginTop: 20,
    },
    logoImage: {
        width: 180,
        height: 60,
    },
    videoContainer: {
        flex: 1,
    },
    bottomSection: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    loginButton: {
        backgroundColor: '#2DB744',
        borderRadius: 16,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    loginButtonText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontFamily: 'SNPro-SemiBold',
    },
    guestButton: {
        backgroundColor: '#F5F0E1',
        borderRadius: 16,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    guestButtonDisabled: {
        opacity: 0.6,
    },
    guestButtonText: {
        color: '#333333',
        fontSize: 18,
        fontFamily: 'SNPro-SemiBold',
    },
    registerRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    registerHint: {
        color: '#888888',
        fontSize: 14,
        fontFamily: 'SNPro-Regular',
    },
    registerLink: {
        color: '#2DB744',
        fontSize: 14,
        fontFamily: 'SNPro-SemiBold',
    },
});
