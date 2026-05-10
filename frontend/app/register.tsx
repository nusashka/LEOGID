import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { register, login, saveAuthData } from '@/api/auth';
import { fetchAgeCategories, type AgeCategory } from '@/api/classifiers';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { AgeCategorySelectionModal } from '@/components/AgeCategorySelectionModal';
import { getEnterNavigationProps } from '@/utils/inputNavigation';

export default function RegisterScreen() {
    const router = useRouter();
    const { stop: stopAudioPlayer } = useAudioPlayer();
    const [loading, setLoading] = useState(false);

    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [ageCategoryId, setAgeCategoryId] = useState<number | null>(null);
    const [agePickerVisible, setAgePickerVisible] = useState(false);
    const [ageCategories, setAgeCategories] = useState<AgeCategory[]>([]);
    const [ageCategoriesLoading, setAgeCategoriesLoading] = useState(true);
    const [ageCategoriesError, setAgeCategoriesError] = useState<string | null>(null);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Focus states
    const [emailFocused, setEmailFocused] = useState(false);
    const [usernameFocused, setUsernameFocused] = useState(false);
    const [passwordFocused, setPasswordFocused] = useState(false);
    const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
    const emailInputRef = useRef<TextInput>(null);
    const usernameInputRef = useRef<TextInput>(null);
    const passwordInputRef = useRef<TextInput>(null);
    const confirmPasswordInputRef = useRef<TextInput>(null);

    // Error states
    const [emailError, setEmailError] = useState<string | null>(null);
    const [usernameError, setUsernameError] = useState<string | null>(null);
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
    const [ageError, setAgeError] = useState<string | null>(null);

    const isFormValid = email.trim().length > 0 &&
        username.trim().length > 0 &&
        password.trim().length > 0 &&
        confirmPassword.trim().length > 0 &&
        ageCategoryId !== null &&
        !ageCategoriesLoading;

    useEffect(() => {
        stopAudioPlayer();
    }, [stopAudioPlayer]);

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

    const handleRegister = async () => {
        Keyboard.dismiss();
        setEmailError(null);
        setUsernameError(null);
        setPasswordError(null);
        setConfirmPasswordError(null);
        setAgeError(null);

        let hasError = false;

        if (!email) {
            setEmailError('Введите email');
            hasError = true;
        }
        if (!username) {
            setUsernameError('Введите никнейм');
            hasError = true;
        }
        if (!password) {
            setPasswordError('Введите пароль');
            hasError = true;
        }
        if (!confirmPassword) {
            setConfirmPasswordError('Повторите пароль');
            hasError = true;
        }
        if (ageCategoriesError) {
            setAgeError('Не удалось загрузить возрастные категории');
            hasError = true;
        } else if (!ageCategoryId) {
            setAgeError('Выберите возрастную категорию');
            hasError = true;
        }

        if (hasError) return;

        if (password !== confirmPassword) {
            setConfirmPasswordError('Пароли не совпадают');
            return;
        }

        setLoading(true);
        try {
            try {
                await register({
                    email,
                    password,
                    username,
                    age_category_id: ageCategoryId!,
                });
            } catch (regError) {
                const msg = regError instanceof Error ? regError.message : '';
                const msgLower = msg.toLowerCase();
                if (
                    msgLower.includes('почта занята') ||
                    msgLower.includes('уже зарегистрирован') ||
                    msgLower.includes('уже существует') ||
                    msgLower.includes('already exists')
                ) {
                    throw new Error('Почта занята');
                }
                // Always proceed to login since the account might be created despite the error
                // (backend may return 500 due to response validation issues)
                console.warn('Registration returned error but proceeding to login:', msg);
            }

            // Log in automatically after registration
            const authData = await login({ email, password });
            await saveAuthData(authData.access_token, authData.refresh_token, authData.session_id);

            // Navigate to verify-email screen
            router.replace({
                pathname: '/verify-email',
                params: { email }
            });
        } catch (error) {
            const msg = error instanceof Error ? error.message : 'Не удалось зарегистрироваться';
            const msgLower = msg.toLowerCase();

            if (msgLower.includes('email') || msgLower.includes('адрес') || msgLower.includes('почт')) {
                setEmailError(msg);
            } else if (msgLower.includes('username') || msgLower.includes('nickname') || msgLower.includes('никнейм') || msgLower.includes('имя')) {
                setUsernameError(msg);
            } else if (msgLower.includes('password') || msgLower.includes('пароль')) {
                setPasswordError(msg);
            } else if (msgLower.includes('age') || msgLower.includes('возраст')) {
                setAgeError(msg);
            } else {
                Alert.alert('Ошибка', msg);
            }
        } finally {
            setLoading(false);
        }
    };

    const selectedAgeLabel = ageCategories.find((cat) => cat.id === ageCategoryId)?.label;
    const agePickerPlaceholder = ageCategoriesLoading
        ? 'Загрузка категорий...'
        : ageCategoriesError
            ? 'Не удалось загрузить категории'
            : 'Выбрать возрастную категорию';

    return (
        <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
        >
            <Text style={styles.title}>Регистрация</Text>

            {/* Email */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Электронная почта</Text>
                <View style={[
                    styles.inputContainer,
                    emailFocused && styles.inputContainerFocused,
                    !!emailError && styles.inputContainerError,
                    !!emailError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                ]}>
                    <TextInput
                        ref={emailInputRef}
                        style={styles.input}
                        placeholder="Введите email"
                        placeholderTextColor="#A0A0A0"
                        value={email}
                        onChangeText={(text) => {
                            setEmail(text);
                            if (emailError) setEmailError(null);
                        }}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        editable={!loading}
                        onFocus={() => setEmailFocused(true)}
                        onBlur={() => setEmailFocused(false)}
                        {...getEnterNavigationProps({ nextRef: usernameInputRef })}
                    />
                </View>
                {!!emailError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>{emailError}</Text>
                    </View>
                )}
            </View>

            {/* Nickname */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Никнейм</Text>
                <View style={[
                    styles.inputContainer,
                    usernameFocused && styles.inputContainerFocused,
                    !!usernameError && styles.inputContainerError,
                    !!usernameError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                ]}>
                    <TextInput
                        ref={usernameInputRef}
                        style={styles.input}
                        placeholder="Введите никнейм"
                        placeholderTextColor="#A0A0A0"
                        value={username}
                        onChangeText={(text) => {
                            setUsername(text);
                            if (usernameError) setUsernameError(null);
                        }}
                        autoCapitalize="none"
                        editable={!loading}
                        onFocus={() => setUsernameFocused(true)}
                        onBlur={() => setUsernameFocused(false)}
                        {...getEnterNavigationProps({ nextRef: passwordInputRef })}
                    />
                </View>
                {!!usernameError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>{usernameError}</Text>
                    </View>
                )}
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Пароль</Text>
                <View style={[
                    styles.inputContainer,
                    passwordFocused && styles.inputContainerFocused,
                    !!passwordError && styles.inputContainerError,
                    !!passwordError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                ]}>
                    <TextInput
                        ref={passwordInputRef}
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Введите пароль"
                        placeholderTextColor="#A0A0A0"
                        value={password}
                        onChangeText={(text) => {
                            setPassword(text);
                            if (passwordError) setPasswordError(null);
                        }}
                        secureTextEntry={!showPassword}
                        editable={!loading}
                        onFocus={() => setPasswordFocused(true)}
                        onBlur={() => setPasswordFocused(false)}
                        {...getEnterNavigationProps({ nextRef: confirmPasswordInputRef })}
                    />
                    <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowPassword(!showPassword)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <FontAwesome
                            name={showPassword ? 'eye' : 'eye-slash'}
                            size={20}
                            color="#B0B0B0"
                        />
                    </TouchableOpacity>
                </View>
                {!!passwordError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>{passwordError}</Text>
                    </View>
                )}
            </View>

            {/* Confirm Password */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Повторите пароль</Text>
                <View style={[
                    styles.inputContainer,
                    confirmPasswordFocused && styles.inputContainerFocused,
                    !!confirmPasswordError && styles.inputContainerError,
                    !!confirmPasswordError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                ]}>
                    <TextInput
                        ref={confirmPasswordInputRef}
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Введите пароль"
                        placeholderTextColor="#A0A0A0"
                        value={confirmPassword}
                        onChangeText={(text) => {
                            setConfirmPassword(text);
                            if (confirmPasswordError) setConfirmPasswordError(null);
                        }}
                        secureTextEntry={!showConfirmPassword}
                        editable={!loading}
                        onFocus={() => setConfirmPasswordFocused(true)}
                        onBlur={() => setConfirmPasswordFocused(false)}
                        {...getEnterNavigationProps({ currentRef: confirmPasswordInputRef })}
                    />
                    <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <FontAwesome
                            name={showConfirmPassword ? 'eye' : 'eye-slash'}
                            size={20}
                            color="#B0B0B0"
                        />
                    </TouchableOpacity>
                </View>
                {!!confirmPasswordError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>{confirmPasswordError}</Text>
                    </View>
                )}
            </View>

            {/* Age Category Picker */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Возрастная категория</Text>
                <TouchableOpacity
                    style={[
                        styles.inputContainer,
                        styles.pickerInput,
                        !!ageError && styles.inputContainerError,
                        !!ageError && { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }
                    ]}
                    onPress={() => {
                        if (ageCategoriesError) {
                            loadAgeCategories();
                        }
                        setAgePickerVisible(true);
                    }}
                    disabled={loading || ageCategoriesLoading}
                    activeOpacity={0.7}
                >
                    <Text style={[
                        styles.pickerText,
                        !selectedAgeLabel && styles.pickerPlaceholder,
                    ]}>
                        {selectedAgeLabel || agePickerPlaceholder}
                    </Text>
                    <FontAwesome name="chevron-down" size={14} color="#B0B0B0" />
                </TouchableOpacity>
                {!!ageError && (
                    <View style={styles.errorContainer}>
                        <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.errorText}>{ageError}</Text>
                    </View>
                )}
            </View>

            <AgeCategorySelectionModal
                visible={agePickerVisible}
                categories={ageCategories}
                selectedId={ageCategoryId}
                loading={ageCategoriesLoading}
                error={ageCategoriesError}
                onSelect={(id) => {
                    setAgeCategoryId(id);
                    if (ageError) setAgeError(null);
                }}
                onConfirm={() => setAgePickerVisible(false)}
                onRequestClose={() => setAgePickerVisible(false)}
                onRetry={loadAgeCategories}
            />

            {/* Forgot password */}
            <TouchableOpacity
                style={styles.forgotPasswordButton}
                onPress={() => router.push('/forgot-password')}
            >
                <Text style={styles.forgotPasswordText}>Забыли пароль?</Text>
            </TouchableOpacity>

            {/* Register button */}
            <TouchableOpacity
                style={[
                    styles.submitButton,
                    isFormValid ? styles.submitButtonActive : styles.submitButtonDisabled,
                    loading && styles.submitButtonDisabled
                ]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.8}
            >
                {loading ? (
                    <ActivityIndicator color="#fff" />
                ) : (
                    <Text style={styles.submitButtonText}>Зарегистрироваться</Text>
                )}
            </TouchableOpacity>

            {/* Privacy policy */}
            <Text style={styles.policyText}>
                Нажимая кнопку «Зарегистрироваться», вы соглашаетесь с{' '}
                <Text style={styles.policyLink}>Политикой конфиденциальности</Text> и{' '}
                <Text style={styles.policyLink}>Правилами использования</Text>.
            </Text>

            {/* Login link */}
            <View style={styles.loginRow}>
                <Text style={styles.loginHint}>Уже есть аккаунт?  </Text>
                <TouchableOpacity onPress={() => router.replace('/login')}>
                    <Text style={styles.loginLink}>Войти</Text>
                </TouchableOpacity>
            </View>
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
        paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 40) + 20 : 80,
        paddingBottom: 40,
    },
    title: {
        fontSize: 30,
        fontFamily: 'SNPro-Bold',
        color: '#000000',
        marginBottom: 32,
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
    eyeButton: {
        padding: 4,
        marginLeft: 8,
    },
    pickerInput: {
        justifyContent: 'space-between',
    },
    pickerText: {
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
        color: '#000000',
    },
    pickerPlaceholder: {
        color: '#A0A0A0',
    },
    forgotPasswordButton: {
        alignSelf: 'flex-start',
        marginBottom: 32,
    },
    forgotPasswordText: {
        color: '#2DB744',
        fontSize: 14,
        fontFamily: 'SNPro-Medium',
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
    policyText: {
        fontSize: 12,
        fontFamily: 'SNPro-Regular',
        color: '#666666',
        textAlign: 'center',
        lineHeight: 18,
        marginBottom: 20,
        paddingHorizontal: 8,
    },
    policyLink: {
        color: '#2DB744',
        fontFamily: 'SNPro-Medium',
    },
    loginRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loginHint: {
        color: '#333333',
        fontSize: 14,
        fontFamily: 'SNPro-Regular',
    },
    loginLink: {
        color: '#2DB744',
        fontSize: 14,
        fontFamily: 'SNPro-SemiBold',
    },
});
