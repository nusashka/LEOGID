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
import { useRouter } from 'expo-router';

import { sendResetCode } from '@/api/auth';
import { getEnterNavigationProps } from '@/utils/inputNavigation';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailInputRef = useRef<TextInput>(null);

  const isFormValid = email.trim().length > 0;

  const handleContinue = async () => {
    if (!isFormValid || loading) {
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    setError(null);

    try {
      await sendResetCode(email.trim());
      router.push({
        pathname: '/forgot-password-code',
        params: { email: email.trim() },
      });
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : '';
      const normalizedMessage =
        message.toLowerCase().includes('not found') ||
        message.toLowerCase().includes('не существует') ||
        message.toLowerCase().includes('не найден')
          ? 'Такой почты не существует'
          : message || 'Такой почты не существует';
      setError(normalizedMessage);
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
      <Text style={styles.title}>Забыли пароль?</Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Электронная почта</Text>
        <View
          style={[
            styles.inputContainer,
            focused && styles.inputContainerFocused,
            !!error && styles.inputContainerError,
            !!error && styles.inputContainerErrorAttached,
          ]}
        >
          <TextInput
            ref={emailInputRef}
            style={[styles.input, focused && styles.inputFocusedText]}
            placeholder="Введите email"
            placeholderTextColor="#A0A0A0"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (error) {
                setError(null);
              }
            }}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            {...getEnterNavigationProps({ currentRef: emailInputRef })}
          />
        </View>
        {!!error && (
          <View style={styles.errorContainer}>
            <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={styles.errorIcon} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[
          styles.submitButton,
          isFormValid ? styles.submitButtonActive : styles.submitButtonDisabled,
        ]}
        onPress={handleContinue}
        disabled={!isFormValid || loading}
        activeOpacity={0.8}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Далее</Text>}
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
    marginBottom: 32,
  },
  fieldGroup: {
    marginBottom: 28,
  },
  label: {
    fontSize: 14,
    fontFamily: 'SNPro-SemiBold',
    color: '#475467',
    marginBottom: 8,
  },
  inputContainer: {
    borderWidth: 1.5,
    borderColor: '#D7DEE8',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    height: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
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
    borderBottomWidth: 0,
  },
  input: {
    fontSize: 16,
    fontFamily: 'SNPro-Regular',
    color: '#31353F',
  },
  inputFocusedText: {
    color: '#31353F',
  },
  errorContainer: {
    backgroundColor: '#FF8A00',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    marginTop: -6,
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
});
