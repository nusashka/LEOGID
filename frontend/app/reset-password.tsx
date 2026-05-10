import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { getResetToken, resetPassword } from '@/api/auth';
import { getEnterNavigationProps } from '@/utils/inputNavigation';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email: string }>();
  const email = emailParam || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmFocused, setConfirmFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);

  const isFormValid = password.trim().length > 0 && confirmPassword.trim().length > 0;

  const handleSubmit = async () => {
    if (!isFormValid || loading) {
      return;
    }

    Keyboard.dismiss();
    setPasswordError(null);
    setConfirmError(null);

    if (password !== confirmPassword) {
      setConfirmError('Неправильный пароль');
      return;
    }

    setLoading(true);

    try {
      const resetToken = await getResetToken();

      if (!resetToken) {
        throw new Error('Сессия сброса пароля истекла. Запросите код повторно');
      }

      await resetPassword({ email, password });
      setSuccess(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Не удалось изменить пароль';
      const lower = message.toLowerCase();

      if (lower.includes('password') || lower.includes('пароль')) {
        setConfirmError(message);
      } else {
        setPasswordError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <View style={styles.successScreen}>
        <Text style={styles.successTitle}>Пароль успешно изменен</Text>
        <TouchableOpacity
          style={styles.successButton}
          onPress={() => router.replace('/login')}
          activeOpacity={0.8}
        >
          <Text style={styles.successButtonText}>Войти</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Введите новый пароль</Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Пароль</Text>
        <View
          style={[
            styles.inputContainer,
            passwordFocused && styles.inputContainerFocused,
            !!passwordError && styles.inputContainerError,
            !!passwordError && styles.inputContainerErrorAttached,
          ]}
        >
          <TextInput
            ref={passwordInputRef}
            style={[
              styles.input,
              passwordFocused && styles.inputFocusedText,
            ]}
            placeholder=""
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (passwordError) {
                setPasswordError(null);
              }
            }}
            secureTextEntry={!showPassword}
            editable={!loading}
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
            {...getEnterNavigationProps({ nextRef: confirmPasswordInputRef })}
          />
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword((current) => !current)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <FontAwesome name={showPassword ? 'eye' : 'eye-slash'} size={20} color="#A0A8B8" />
          </TouchableOpacity>
        </View>
        {!!passwordError && (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={styles.errorIcon} />
            <Text style={styles.errorText}>{passwordError}</Text>
          </View>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Повторите пароль</Text>
        <View
          style={[
            styles.inputContainer,
            confirmFocused && styles.inputContainerFocused,
            !!confirmError && styles.inputContainerError,
            !!confirmError && styles.inputContainerErrorAttached,
          ]}
        >
          <TextInput
            ref={confirmPasswordInputRef}
            style={[
              styles.input,
              confirmFocused && styles.inputFocusedText,
            ]}
            placeholder=""
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              if (confirmError) {
                setConfirmError(null);
              }
            }}
            secureTextEntry={!showConfirmPassword}
            editable={!loading}
            onFocus={() => setConfirmFocused(true)}
            onBlur={() => setConfirmFocused(false)}
            {...getEnterNavigationProps({ currentRef: confirmPasswordInputRef })}
          />
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowConfirmPassword((current) => !current)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <FontAwesome name={showConfirmPassword ? 'eye' : 'eye-slash'} size={20} color="#A0A8B8" />
          </TouchableOpacity>
        </View>
        {!!confirmError && (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={styles.errorIcon} />
            <Text style={styles.errorText}>{confirmError}</Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.submitButton,
          isFormValid ? styles.submitButtonActive : styles.submitButtonDisabled,
        ]}
        onPress={handleSubmit}
        disabled={!isFormValid || loading}
        activeOpacity={0.8}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Войти</Text>}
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
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 40) + 20 : 80,
    paddingBottom: 40,
  },
  title: {
    fontSize: 30,
    fontFamily: 'SNPro-Bold',
    color: '#000000',
    marginBottom: 28,
  },
  fieldGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontFamily: 'SNPro-SemiBold',
    color: '#475467',
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D7DEE8',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    height: 48,
    paddingHorizontal: 14,
  },
  inputContainerFocused: {
    borderColor: '#21C45D',
  },
  inputContainerError: {
    borderColor: '#FF8A00',
  },
  inputContainerErrorAttached: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'SNPro-Regular',
    color: '#31353F',
  },
  inputFocusedText: {
    color: '#31353F',
  },
  eyeButton: {
    padding: 4,
    marginLeft: 8,
  },
  errorContainer: {
    backgroundColor: '#FF8A00',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    marginTop: -1,
  },
  errorIcon: {
    marginRight: 8,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'SNPro-Medium',
  },
  submitButton: {
    borderRadius: 16,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  submitButtonActive: {
    backgroundColor: '#08B63F',
  },
  submitButtonDisabled: {
    backgroundColor: '#88DFA5',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: 'SNPro-SemiBold',
  },
  successScreen: {
    flex: 1,
    backgroundColor: '#08B63F',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 40) + 20 : 80,
    paddingBottom: 48,
  },
  successTitle: {
    marginTop: '55%',
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 40,
    fontFamily: 'SNPro-Bold',
  },
  successButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: '#E6E0D4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successButtonText: {
    color: '#08B63F',
    fontSize: 18,
    fontFamily: 'SNPro-SemiBold',
  },
});
