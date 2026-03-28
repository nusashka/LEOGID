import React, { useState, useEffect, useRef } from 'react';
import {
    StyleSheet,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    ScrollView,
    Keyboard,
    View,
    Text,
    Platform,
    StatusBar,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { sendVerificationCode, verifyEmail, saveAuthData } from '@/api/auth';
import { useLoading } from '@/context/LoadingContext';

export default function VerifyEmailScreen() {
    const router = useRouter();
    const { email: emailParam } = useLocalSearchParams<{ email: string }>();
    const email = emailParam || '';

    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [sendingCode, setSendingCode] = useState(false);
    const [timer, setTimer] = useState(0);
    const [codeError, setCodeError] = useState<string | null>(null);
    const [isCodeFocused, setIsCodeFocused] = useState(false);
    const [success, setSuccess] = useState(false);
    const { showLoading, hideLoading } = useLoading();

    const timerRef = useRef<any>(null);

    useEffect(() => {
        // Safety hide when screen is mounted
        hideLoading();

        if (timer > 0) {
            timerRef.current = setTimeout(() => setTimer(timer - 1), 1000);
        } else if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [timer]);

    const handleSendCode = async () => {
        if (sendingCode || timer > 0) return;

        setSendingCode(true);
        try {
            await sendVerificationCode(email);
            setTimer(30);
            Alert.alert('Успешно', 'Код отправлен на вашу почту');
        } catch (error) {
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось отправить код');
        } finally {
            setSendingCode(false);
        }
    };

    const handleVerify = async () => {
        if (!code || loading) return;

        setLoading(true);
        setCodeError(null);
        try {
            const response = await verifyEmail(email, code);
            await saveAuthData(response.access_token, response.refresh_token, response.session_id);
            setSuccess(true);
            setTimeout(() => {
                showLoading();
                router.replace('/(tabs)');
            }, 1500);
        } catch (error) {
            setCodeError(error instanceof Error ? error.message : 'Неверный код');
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
        >
            <TouchableOpacity 
                style={styles.backButton}
                onPress={() => router.back()}
            >
                <FontAwesome name="chevron-left" size={20} color="#000" />
            </TouchableOpacity>

            <Text style={styles.title}>Подтверждение почты</Text>
            <Text style={styles.subtitle}>
                Мы отправили код подтверждения на адрес:{'\n'}
                <Text style={styles.emailText}>{email}</Text>
            </Text>

            {/* Code Input */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Код из письма</Text>
                <View style={[
                    styles.inputContainer,
                    isCodeFocused && styles.inputContainerFocused,
                    !!codeError && styles.inputContainerError,
                    !!codeError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                ]}>
                    <TextInput
                        style={styles.input}
                        placeholder="Введите код"
                        placeholderTextColor="#A0A0A0"
                        value={code}
                        onChangeText={(text) => {
                            setCode(text);
                            if (codeError) setCodeError(null);
                        }}
                        keyboardType="number-pad"
                        editable={!loading}
                        onFocus={() => setIsCodeFocused(true)}
                        onBlur={() => setIsCodeFocused(false)}
                    />
                </View>
                {!!codeError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>Неверный код</Text>
                    </View>
                )}
            </View>

            {/* Success Message */}
            {success && (
                <View style={styles.successContainer}>
                    <FontAwesome name="check-circle" size={20} color="#2DB744" style={{ marginRight: 8 }} />
                    <Text style={styles.successText}>Почта успешно привязана</Text>
                </View>
            )}

            {/* Resend Code */}
            <TouchableOpacity 
                style={[styles.resendButton, (timer > 0 || sendingCode) && styles.resendButtonDisabled]}
                onPress={handleSendCode}
                disabled={timer > 0 || sendingCode}
            >
                <Text style={[styles.resendText, (timer > 0 || sendingCode) && styles.resendTextDisabled]}>
                    {timer > 0 ? `Отправить код снова (0:${timer < 10 ? `0${timer}` : timer})` : 'Отправить код снова'}
                </Text>
            </TouchableOpacity>

            {/* Verify Button */}
            <TouchableOpacity
                style={[
                    styles.submitButton,
                    code.length > 0 ? styles.submitButtonActive : styles.submitButtonDisabled,
                    loading && styles.submitButtonDisabled
                ]}
                onPress={handleVerify}
                disabled={loading || code.length === 0}
                activeOpacity={0.8}
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.submitButtonText}>Подтвердить</Text>
                )}
            </TouchableOpacity>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scrollView: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    container: {
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 40) + 20 : 60,
        paddingBottom: 40,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 30,
        fontFamily: 'SNPro-Bold',
        color: '#000000',
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
        color: '#666666',
        lineHeight: 24,
        marginBottom: 32,
    },
    emailText: {
        fontFamily: 'SNPro-SemiBold',
        color: '#2DB744',
    },
    fieldGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontFamily: 'SNPro-Regular',
        color: '#333333',
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#E0E0E0',
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        height: 52,
        paddingHorizontal: 16,
    },
    inputContainerFocused: {
        borderColor: '#2DB744',
        borderWidth: 2,
    },
    inputContainerError: {
        borderColor: '#FF8800',
        borderWidth: 2,
    },
    errorContainer: {
        backgroundColor: '#FF8800',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderBottomLeftRadius: 12,
        borderBottomRightRadius: 12,
        marginTop: -2,
    },
    errorText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontFamily: 'SNPro-Medium',
    },
    input: {
        flex: 1,
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
        color: '#000000',
        height: '100%',
    },
    successContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 24,
        backgroundColor: '#F0FAF0',
        padding: 12,
        borderRadius: 12,
    },
    successText: {
        color: '#2DB744',
        fontSize: 16,
        fontFamily: 'SNPro-Medium',
    },
    resendButton: {
        alignSelf: 'center',
        marginBottom: 32,
    },
    resendButtonDisabled: {
        opacity: 0.6,
    },
    resendText: {
        color: '#2DB744',
        fontSize: 16,
        fontFamily: 'SNPro-Medium',
    },
    resendTextDisabled: {
        color: '#A0A0A0',
    },
    submitButton: {
        borderRadius: 16,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    submitButtonActive: {
        backgroundColor: '#2DB744',
    },
    submitButtonDisabled: {
        backgroundColor: '#6FCF7C',
    },
    submitButtonText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontFamily: 'SNPro-SemiBold',
    },
});
