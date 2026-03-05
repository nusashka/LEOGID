import React, { useState } from 'react';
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
    Modal,
    FlatList,
    Platform,
    StatusBar,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter } from 'expo-router';
import { register } from '@/api/auth';

const AGE_CATEGORIES = [
    { id: 1, label: '5-7 лет' },
    { id: 2, label: '8-10 лет' },
    { id: 3, label: '11-12 лет' },
    { id: 4, label: 'Взрослый' },
];

export default function RegisterScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [ageCategoryId, setAgeCategoryId] = useState<number | null>(null);
    const [agePickerVisible, setAgePickerVisible] = useState(false);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    // Focus states
    const [emailFocused, setEmailFocused] = useState(false);
    const [passwordFocused, setPasswordFocused] = useState(false);
    const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);

    const handleRegister = async () => {
        Keyboard.dismiss();
        if (!email || !password || !confirmPassword) {
            Alert.alert('Ошибка', 'Заполните все поля');
            return;
        }
        if (password !== confirmPassword) {
            Alert.alert('Ошибка', 'Пароли не совпадают');
            return;
        }
        if (!ageCategoryId) {
            Alert.alert('Ошибка', 'Выберите возрастную категорию');
            return;
        }

        setLoading(true);
        try {
            await register({
                email,
                password,
                username: email,
                age_category_id: ageCategoryId,
            });
            Alert.alert('Успешно', 'Аккаунт создан. Теперь войдите');
            router.replace('/login');
        } catch (error) {
            Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось зарегистрироваться');
        } finally {
            setLoading(false);
        }
    };

    const selectedAgeLabel = AGE_CATEGORIES.find((cat) => cat.id === ageCategoryId)?.label;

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
                ]}>
                    <TextInput
                        style={styles.input}
                        placeholder="Введите email"
                        placeholderTextColor="#A0A0A0"
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        editable={!loading}
                        onFocus={() => setEmailFocused(true)}
                        onBlur={() => setEmailFocused(false)}
                    />
                </View>
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Пароль</Text>
                <View style={[
                    styles.inputContainer,
                    passwordFocused && styles.inputContainerFocused,
                ]}>
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Введите пароль"
                        placeholderTextColor="#A0A0A0"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        editable={!loading}
                        onFocus={() => setPasswordFocused(true)}
                        onBlur={() => setPasswordFocused(false)}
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
            </View>

            {/* Confirm Password */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Повторите пароль</Text>
                <View style={[
                    styles.inputContainer,
                    confirmPasswordFocused && styles.inputContainerFocused,
                ]}>
                    <TextInput
                        style={[styles.input, { flex: 1 }]}
                        placeholder="Введите пароль"
                        placeholderTextColor="#A0A0A0"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showConfirmPassword}
                        editable={!loading}
                        onFocus={() => setConfirmPasswordFocused(true)}
                        onBlur={() => setConfirmPasswordFocused(false)}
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
            </View>

            {/* Age Category Picker */}
            <View style={styles.fieldGroup}>
                <Text style={styles.label}>Возрастная категория</Text>
                <TouchableOpacity
                    style={[styles.inputContainer, styles.pickerInput]}
                    onPress={() => setAgePickerVisible(true)}
                    disabled={loading}
                    activeOpacity={0.7}
                >
                    <Text style={[
                        styles.pickerText,
                        !selectedAgeLabel && styles.pickerPlaceholder,
                    ]}>
                        {selectedAgeLabel || 'Выберите категорию'}
                    </Text>
                    <FontAwesome name="chevron-down" size={14} color="#B0B0B0" />
                </TouchableOpacity>
            </View>

            {/* Age Category Modal */}
            <Modal
                visible={agePickerVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setAgePickerVisible(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setAgePickerVisible(false)}
                >
                    <View style={styles.modalContent}>
                        <FlatList
                            data={AGE_CATEGORIES}
                            keyExtractor={(item) => item.id.toString()}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.pickerItem,
                                        ageCategoryId === item.id && styles.pickerItemSelected,
                                    ]}
                                    onPress={() => {
                                        setAgeCategoryId(item.id);
                                        setAgePickerVisible(false);
                                    }}
                                >
                                    <Text style={[
                                        styles.pickerItemText,
                                        ageCategoryId === item.id && styles.pickerItemTextSelected,
                                    ]}>
                                        {item.label}
                                    </Text>
                                    {ageCategoryId === item.id && (
                                        <FontAwesome name="check" size={16} color="#2DB744" />
                                    )}
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Forgot password */}
            <TouchableOpacity style={styles.forgotPasswordButton}>
                <Text style={styles.forgotPasswordText}>Забыли пароль?</Text>
            </TouchableOpacity>

            {/* Register button */}
            <TouchableOpacity
                style={[styles.submitButton, loading && styles.submitButtonDisabled]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.8}
                onPressIn={(e) => {
                    // @ts-ignore
                    e.currentTarget?.setNativeProps?.({ style: { backgroundColor: '#1B7A28' } });
                }}
                onPressOut={(e) => {
                    // @ts-ignore
                    e.currentTarget?.setNativeProps?.({ style: { backgroundColor: '#6FCF7C' } });
                }}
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
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '85%',
        maxHeight: 300,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
    },
    pickerItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#F0F0F0',
    },
    pickerItemSelected: {
        backgroundColor: '#F0FAF0',
    },
    pickerItemText: {
        fontSize: 16,
        fontFamily: 'SNPro-Regular',
        color: '#333333',
    },
    pickerItemTextSelected: {
        color: '#2DB744',
        fontFamily: 'SNPro-SemiBold',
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
        backgroundColor: '#6FCF7C',
        borderRadius: 30,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    submitButtonDisabled: {
        opacity: 0.6,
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
