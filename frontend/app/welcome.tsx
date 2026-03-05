import React, { useRef, useState } from 'react';
import {
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    View,
    Text,
    StatusBar,
    Platform,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { useRouter } from 'expo-router';
import { guestLogin, saveGuestAuthData } from '@/api/auth';

export default function WelcomeScreen() {
    const router = useRouter();
    const videoRef = useRef<Video>(null);
    const [guestLoading, setGuestLoading] = useState(false);

    const handleGuestLogin = async () => {
        setGuestLoading(true);
        try {
            const response = await guestLogin();
            await saveGuestAuthData(response.guest_token);
            router.replace('/(tabs)');
        } catch (error) {
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти как гость');
        } finally {
            setGuestLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <Video
                ref={videoRef}
                source={require('../assets/video/welcome.mov')}
                resizeMode={ResizeMode.COVER}
                shouldPlay
                isLooping
                isMuted
                style={StyleSheet.absoluteFillObject}
            />

            <StatusBar barStyle="dark-content" />

            <View style={styles.logoContainer}>
                <View style={styles.logoBadge}>
                    <Text style={styles.logoText}>ЛЕОГИД</Text>
                </View>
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
                    onPress={handleGuestLogin}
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
    logoBadge: {
        backgroundColor: '#2DB744',
        borderRadius: 12,
        paddingHorizontal: 20,
        paddingVertical: 10,
    },
    logoText: {
        color: '#FFFFFF',
        fontSize: 28,
        fontFamily: 'SNPro-Bold',
        letterSpacing: 2,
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
        borderRadius: 30,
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
        borderRadius: 30,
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
