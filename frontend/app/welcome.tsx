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
    Modal,
    FlatList,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useRouter } from 'expo-router';
import { guestLogin, saveGuestAuthData } from '@/api/auth';
import { useLoading } from '@/context/LoadingContext';
import { fetchAgeCategories, type AgeCategory } from '@/api/classifiers';
import { useAudioPlayer } from '@/context/AudioPlayerContext';

export default function WelcomeScreen() {
    const router = useRouter();
    const [guestLoading, setGuestLoading] = useState(false);
    const [showGuestWarning, setShowGuestWarning] = useState(false);
    const [ageCategoryId, setAgeCategoryId] = useState<number | null>(null);
    const [agePickerVisible, setAgePickerVisible] = useState(false);
    const [ageError, setAgeError] = useState<string | null>(null);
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

    const player = useVideoPlayer(require('../assets/video/welcome.mov'), p => {
        p.loop = true;
        p.muted = true;
        p.play();
    });

    const confirmGuestLogin = async () => {
        if (ageCategoriesLoading) {
            setAgeError('Возрастные категории еще загружаются');
            return;
        }
        if (ageCategoriesError) {
            setAgeError('Не удалось загрузить возрастные категории');
            return;
        }
        if (ageCategoryId == null) {
            setAgeError('Выберите возрастную категорию');
            return;
        }

        setShowGuestWarning(false);
        setGuestLoading(true);
        try {
            const response = await guestLogin({ age_category_id: ageCategoryId });
            await saveGuestAuthData(response.guest_token, ageCategoryId);
            showLoading();
            router.replace('/(tabs)');
        } catch (error) {
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти как гость');
        } finally {
            setGuestLoading(false);
        }
    };

    const closeGuestWarning = () => {
        setShowGuestWarning(false);
        setAgePickerVisible(false);
        setAgeError(null);
    };

    const selectedAgeLabel = ageCategories.find((cat) => cat.id === ageCategoryId)?.label;
    const agePickerPlaceholder = ageCategoriesLoading
        ? 'Загрузка категорий...'
        : ageCategoriesError
            ? 'Не удалось загрузить категории'
            : 'Выберите категорию';

    return (
        <View style={styles.container}>
            <VideoView
                player={player}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
                nativeControls={false}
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
                        setAgeError(null);
                        setShowGuestWarning(true);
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

            <Modal
                visible={showGuestWarning}
                transparent={true}
                animationType="fade"
                onRequestClose={closeGuestWarning}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Внимание</Text>
                        <Text style={styles.modalText}>
                            Прогресс в режиме гостя не сохранится. Продолжить?
                        </Text>

                        <View style={styles.ageField}>
                            <Text style={styles.ageLabel}>Возрастная категория</Text>
                            <TouchableOpacity
                                style={[
                                    styles.agePickerTrigger,
                                    !!ageError && styles.agePickerTriggerError,
                                    agePickerVisible && styles.agePickerTriggerOpen,
                                ]}
                                onPress={() => {
                                    if (ageCategoriesError) {
                                        loadAgeCategories();
                                        return;
                                    }
                                    if (!ageCategoriesLoading) {
                                        setAgePickerVisible((visible) => !visible);
                                    }
                                }}
                                disabled={ageCategoriesLoading}
                                activeOpacity={0.8}
                            >
                                <Text
                                    style={[
                                        styles.agePickerText,
                                        !selectedAgeLabel && styles.agePickerPlaceholder,
                                    ]}
                                >
                                    {selectedAgeLabel || agePickerPlaceholder}
                                </Text>
                                <Text style={styles.agePickerChevron}>
                                    {agePickerVisible ? '▲' : '▼'}
                                </Text>
                            </TouchableOpacity>
                            {!!ageError && <Text style={styles.ageErrorText}>{ageError}</Text>}
                            {agePickerVisible && (
                                <View style={styles.ageOptions}>
                                    <FlatList
                                        data={ageCategories}
                                        keyExtractor={(item) => item.id.toString()}
                                        renderItem={({ item }) => (
                                            <TouchableOpacity
                                                style={[
                                                    styles.ageOption,
                                                    ageCategoryId === item.id && styles.ageOptionSelected,
                                                ]}
                                                onPress={() => {
                                                    setAgeCategoryId(item.id);
                                                    setAgeError(null);
                                                    setAgePickerVisible(false);
                                                }}
                                                activeOpacity={0.8}
                                            >
                                                <Text
                                                    style={[
                                                        styles.ageOptionText,
                                                        ageCategoryId === item.id && styles.ageOptionTextSelected,
                                                    ]}
                                                >
                                                    {item.label}
                                                </Text>
                                                {ageCategoryId === item.id && (
                                                    <Text style={styles.ageOptionCheck}>✓</Text>
                                                )}
                                            </TouchableOpacity>
                                        )}
                                    />
                                </View>
                            )}
                        </View>
                        
                        <View style={styles.modalButtons}>
                            <TouchableOpacity 
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={closeGuestWarning}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.cancelButtonText}>Отмена</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.modalButton, styles.continueButton]}
                                onPress={confirmGuestLogin}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.continueButtonText}>Продолжить</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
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
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modalContent: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 24,
        width: '100%',
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: 'SNPro-SemiBold',
        color: '#333333',
        marginBottom: 12,
    },
    modalText: {
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
        color: '#666666',
        textAlign: 'center',
        marginBottom: 20,
        lineHeight: 24,
    },
    ageField: {
        width: '100%',
        marginBottom: 24,
    },
    ageLabel: {
        fontSize: 14,
        fontFamily: 'SNPro-Regular',
        color: '#333333',
        marginBottom: 8,
    },
    agePickerTrigger: {
        height: 48,
        borderWidth: 1.5,
        borderColor: '#E0E0E0',
        borderRadius: 12,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#FFFFFF',
    },
    agePickerTriggerOpen: {
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
    },
    agePickerTriggerError: {
        borderColor: '#DC3545',
    },
    agePickerText: {
        flex: 1,
        color: '#333333',
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
    },
    agePickerPlaceholder: {
        color: '#A0A0A0',
    },
    agePickerChevron: {
        color: '#B0B0B0',
        fontSize: 12,
        marginLeft: 8,
    },
    ageErrorText: {
        color: '#DC3545',
        fontSize: 13,
        fontFamily: 'SNPro-Regular',
        marginTop: 6,
    },
    ageOptions: {
        borderWidth: 1.5,
        borderTopWidth: 0,
        borderColor: '#E0E0E0',
        borderBottomLeftRadius: 12,
        borderBottomRightRadius: 12,
        overflow: 'hidden',
        backgroundColor: '#FFFFFF',
    },
    ageOption: {
        minHeight: 44,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderTopWidth: 1,
        borderTopColor: '#F0F0F0',
    },
    ageOptionSelected: {
        backgroundColor: '#F0F9F2',
    },
    ageOptionText: {
        color: '#333333',
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
    },
    ageOptionTextSelected: {
        color: '#2DB744',
        fontFamily: 'SNPro-SemiBold',
    },
    ageOptionCheck: {
        color: '#2DB744',
        fontSize: 16,
        fontFamily: 'SNPro-SemiBold',
    },
    modalButtons: {
        flexDirection: 'row',
        width: '100%',
        justifyContent: 'space-between',
    },
    modalButton: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelButton: {
        backgroundColor: '#F5F0E1',
        marginRight: 6,
    },
    continueButton: {
        backgroundColor: '#2DB744',
        marginLeft: 6,
    },
    cancelButtonText: {
        color: '#333333',
        fontSize: 16,
        fontFamily: 'SNPro-SemiBold',
    },
    continueButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontFamily: 'SNPro-SemiBold',
    },
});
