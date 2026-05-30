import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { sendVerificationCode, verifyEmail } from '@/api/auth';
import { AuthCodeInput } from '@/components/AuthCodeInput';
import { useLoading } from '@/context/LoadingContext';
import { maskEmail } from '@/utils/auth';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email: string }>();
  const email = emailParam || '';
  const { showLoading, hideLoading } = useLoading();
  const [code, setCode] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [visibleErrorText, setVisibleErrorText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [success, setSuccess] = useState(false);
  const [timer, setTimer] = useState(RESEND_SECONDS);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    hideLoading();
  }, [hideLoading]);

  useEffect(() => {
    if (timer > 0) {
      timerRef.current = setTimeout(() => setTimer((current) => current - 1), 1000);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [timer]);

  const isCodeComplete = code.length === CODE_LENGTH;
  const codeStatus = success ? 'success' : visibleErrorText ? 'error' : 'default';

  const handleCodeChange = (nextCode: string) => {
    if (visibleErrorText || errorCode) {
      setVisibleErrorText(null);
      setErrorCode('');
    }

    setCode(nextCode);
  };

  const handleSubmit = async () => {
    if (!isCodeComplete || loading) {
      return;
    }

    const submittedCode = code;
    Keyboard.dismiss();
    setLoading(true);
    setVisibleErrorText(null);

    try {
      await verifyEmail(submittedCode);
      setSuccess(true);

      setTimeout(() => {
        showLoading();
        router.replace('/select-zoo');
      }, 1200);
    } catch {
      setSuccess(false);
      setErrorCode(submittedCode);
      setCode('');
      setVisibleErrorText('Неправильный код');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (sendingCode || timer > 0) {
      return;
    }

    setSendingCode(true);
    try {
      await sendVerificationCode();
      setCode('');
      setErrorCode('');
      setVisibleErrorText(null);
      setTimer(RESEND_SECONDS);
    } catch (error) {
      Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось отправить код');
    } finally {
      setSendingCode(false);
    }
  };

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Введите код</Text>
      <Text style={styles.subtitle}>
        Мы отправили код подтверждения на ваш email:{' '}
        <Text style={styles.emailText}>{maskEmail(email)}</Text>
      </Text>

      <AuthCodeInput
        value={code}
        displayValue={visibleErrorText ? errorCode : code}
        onChange={handleCodeChange}
        disabled={loading}
        status={codeStatus}
      />

      {!!visibleErrorText && (
        <View style={styles.errorContainer}>
          <FontAwesome name="exclamation-circle" size={16} color="#FFF" style={styles.errorIcon} />
          <Text style={styles.errorText}>{visibleErrorText}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.submitButton,
          isCodeComplete ? styles.submitButtonActive : styles.submitButtonDisabled,
          loading && isCodeComplete && styles.submitButtonLoading,
          success && styles.submitButtonSuccess,
        ]}
        onPress={handleSubmit}
        disabled={!isCodeComplete || loading}
        activeOpacity={0.8}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>Далее</Text>}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.resendButton}
        onPress={handleResend}
        disabled={timer > 0 || sendingCode}
        activeOpacity={0.8}
      >
        <Text style={[styles.resendText, timer === 0 && !sendingCode && styles.resendTextReady]}>
          Отправить код повторно{' '}
          <Text style={styles.timerText}>{timer > 0 ? `${timer}с.` : sendingCode ? '...' : ''}</Text>
        </Text>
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
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 24,
    color: '#475467',
    fontFamily: 'SNPro-SemiBold',
    marginBottom: 16,
    maxWidth: 320,
  },
  emailText: {
    color: '#00B347',
  },
  errorContainer: {
    backgroundColor: '#FF8A00',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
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
    marginTop: 28,
  },
  submitButtonActive: {
    backgroundColor: '#08B63F',
  },
  submitButtonDisabled: {
    backgroundColor: '#88DFA5',
  },
  submitButtonLoading: {
    backgroundColor: '#087D30',
  },
  submitButtonSuccess: {
    backgroundColor: '#087D30',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: 'SNPro-SemiBold',
  },
  resendButton: {
    alignItems: 'center',
    marginTop: 18,
  },
  resendText: {
    fontSize: 14,
    fontFamily: 'SNPro-SemiBold',
    color: '#88DFA5',
  },
  resendTextReady: {
    color: '#08B63F',
  },
  timerText: {
    color: '#C7C9D0',
  },
});
