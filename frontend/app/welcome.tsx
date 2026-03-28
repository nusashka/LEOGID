import React, { useState } from 'react';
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
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useRouter } from 'expo-router';
import { guestLogin, saveGuestAuthData } from '@/api/auth';
import { useLoading } from '@/context/LoadingContext';

export default function WelcomeScreen() {
    const router = useRouter();
    const [guestLoading, setGuestLoading] = useState(false);
    const [showGuestWarning, setShowGuestWarning] = useState(false);
    const { showLoading, hideLoading } = useLoading();

    React.useEffect(() => {
        hideLoading();
    }, []);

    const player = useVideoPlayer(require('../assets/video/welcome.mov'), p => {
        p.loop = true;
        p.muted = true;
        p.play();
    });

    const confirmGuestLogin = async () => {
        setShowGuestWarning(false);
        setGuestLoading(true);
        try {
            const response = await guestLogin();
            await saveGuestAuthData(response.guest_token);
            showLoading();
            router.replace('/(tabs)');
        } catch (error) {
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти как гость');
        } finally {
            setGuestLoading(false);
        }
    };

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
                    onPress={() => setShowGuestWarning(true)}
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
                onRequestClose={() => setShowGuestWarning(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Внимание</Text>
                        <Text style={styles.modalText}>
                            Прогресс в режиме гостя не сохранится. Продолжить?
                        </Text>
                        
                        <View style={styles.modalButtons}>
                            <TouchableOpacity 
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setShowGuestWarning(false)}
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
        marginBottom: 24,
        lineHeight: 24,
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
