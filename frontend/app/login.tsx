import React, { useEffect, useRef, useState } from 'react';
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
import { login, saveAuthData } from '@/api/auth';
import { useLoading } from '@/context/LoadingContext';
import { useAudioPlayer } from '@/context/AudioPlayerContext';
import { getEnterNavigationProps } from '@/utils/inputNavigation';

export default function LoginScreen() {
  const router = useRouter();
  const { showLoading } = useLoading();
  const { stop: stopAudioPlayer } = useAudioPlayer();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const isFormValid = email.trim().length > 0 && password.trim().length > 0;

  useEffect(() => {
    stopAudioPlayer();
  }, [stopAudioPlayer]);

  const handleLogin = async () => {
    Keyboard.dismiss();
    setEmailError(null);
    setPasswordError(null);

    if (!email || !password) {
      Alert.alert('Ошибка', 'Введите email и пароль');
      return;
    }

    setLoading(true);
    try {
      const response = await login({ email, password });
      await saveAuthData(response.access_token, response.refresh_token, response.session_id);
      showLoading();
      router.replace('/select-zoo');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Не удалось войти';
      const msgLower = msg.toLowerCase();

      if (msgLower.includes('email') || msgLower.includes('адрес') || msgLower.includes('почт')) {
        setEmailError(msg);
      } else if (msgLower.includes('password') || msgLower.includes('пароль')) {
        setPasswordError(msg);
      } else {
        Alert.alert('Ошибка', msg);
      }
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
      <Text style={styles.title}>Вход в аккаунт</Text>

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
            {...getEnterNavigationProps({ nextRef: passwordInputRef })}
          />
        </View>
        {!!emailError && (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.errorText}>{emailError}</Text>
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
            {...getEnterNavigationProps({ currentRef: passwordInputRef })}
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

      {/* Forgot password */}
      <TouchableOpacity
        style={styles.forgotPasswordButton}
        onPress={() => router.push('/forgot-password')}
      >
        <Text style={styles.forgotPasswordText}>Забыли пароль?</Text>
      </TouchableOpacity>

      {/* Login button */}
      <TouchableOpacity
        style={[
          styles.submitButton,
          isFormValid ? styles.submitButtonActive : styles.submitButtonDisabled,
          loading && styles.submitButtonDisabled
        ]}
        onPress={handleLogin}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Войти</Text>
        )}
      </TouchableOpacity>

      {/* Register link */}
      <View style={styles.registerRow}>
        <Text style={styles.registerHint}>Нет аккаунта?  </Text>
        <TouchableOpacity onPress={() => router.replace('/register')}>
          <Text style={styles.registerLink}>Зарегистрироваться</Text>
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
    marginBottom: 20,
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
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerHint: {
    color: '#333333',
    fontSize: 14,
    fontFamily: 'SNPro-Regular',
  },
  registerLink: {
    color: '#2DB744',
    fontSize: 14,
    fontFamily: 'SNPro-SemiBold',
  },
});
