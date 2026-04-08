import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  ScrollView,
  Keyboard,
} from 'react-native';

import { Text, View, useThemeColor } from '@/components/Themed';
import { login, register, saveAuthData, guestLogin, saveGuestAuthData } from '@/api/auth';
import { useRouter } from 'expo-router';

const AGE_CATEGORIES = [
  { id: 1, label: '5-7 лет' },
  { id: 2, label: '8-10 лет' },
  { id: 3, label: '11-12 лет' },
  { id: 4, label: 'Взрослый' },
];

export default function LoginScreen() {
  const router = useRouter();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const backgroundColor = useThemeColor({}, 'background');
  const inputBackgroundColor = useThemeColor({ light: '#fff', dark: '#1a1a1a' }, 'background');
  const inputBorderColor = useThemeColor({ light: '#ccc', dark: '#444' }, 'text');
  const selectedItemBg = useThemeColor({ light: '#e6f2f9', dark: '#2a2a2a' }, 'background');
  const selectedItemText = useThemeColor({ light: '#2f95dc', dark: '#4a9fd8' }, 'text');

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [email, setEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [ageCategoryId, setAgeCategoryId] = useState(1);
  const [agePickerVisible, setAgePickerVisible] = useState(false);

  const handleLogin = async () => {
    if (!loginEmail || !password) {
      Alert.alert('Ошибка', 'Введите email и пароль');
      return;
    }

    setLoading(true);
    try {
      const response = await login({ email: loginEmail, password });
      await saveAuthData(response.access_token, response.refresh_token, response.session_id);
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    Keyboard.dismiss();
    if (!email || !regUsername || !regPassword) {
      Alert.alert('Ошибка', 'Заполните все поля');
      return;
    }

    console.log('Register payload:', {
      email,
      password: regPassword,
      username: regUsername,
      age_category_id: ageCategoryId,
    });

    setLoading(true);
    try {
      await register({
        email,
        password: regPassword,
        username: regUsername,
        age_category_id: ageCategoryId,
      });
      Alert.alert('Успешно', 'Аккаунт создан. Теперь войдите');
      setIsLoginMode(true);
    } catch (error) {
      Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  };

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
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>{isLoginMode ? 'Вход' : 'Регистрация'}</Text>

      {!isLoginMode && (
        <>
          <TextInput
            style={[styles.input, { backgroundColor: inputBackgroundColor, color: textColor, borderColor: inputBorderColor }]}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
            placeholderTextColor={inputBorderColor}
          />
          <TextInput
            style={[styles.input, { backgroundColor: inputBackgroundColor, color: textColor, borderColor: inputBorderColor }]}
            placeholder="Имя пользователя"
            value={regUsername}
            onChangeText={setRegUsername}
            editable={!loading}
            placeholderTextColor={inputBorderColor}
          />
          <TextInput
            style={[styles.input, { backgroundColor: inputBackgroundColor, color: textColor, borderColor: inputBorderColor }]}
            placeholder="Пароль"
            value={regPassword}
            onChangeText={setRegPassword}
            secureTextEntry
            editable={!loading}
            placeholderTextColor={inputBorderColor}
          />
          <TouchableOpacity
            style={[styles.input, styles.pickerInput, { backgroundColor: inputBackgroundColor, borderColor: inputBorderColor }]}
            onPress={() => setAgePickerVisible(true)}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Text style={[styles.pickerInputText, { color: textColor }]}>
              {AGE_CATEGORIES.find((cat) => cat.id === ageCategoryId)?.label}
            </Text>
            <Text style={[styles.pickerArrow, { color: textColor }]}>▼</Text>
          </TouchableOpacity>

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
              <View style={[styles.modalContent, { backgroundColor: inputBackgroundColor }]}>
                <FlatList
                  data={AGE_CATEGORIES}
                  keyExtractor={(item) => item.id.toString()}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[
                        styles.pickerItem,
                        { borderBottomColor: inputBorderColor },
                        ageCategoryId === item.id && { backgroundColor: selectedItemBg },
                      ]}
                      onPress={() => {
                        setAgeCategoryId(item.id);
                        setAgePickerVisible(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.pickerItemText,
                          { color: textColor },
                          ageCategoryId === item.id && { color: selectedItemText },
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  )}
                />
              </View>
            </TouchableOpacity>
          </Modal>
        </>
      )}

      {isLoginMode && (
        <>
          <TextInput
            style={[styles.input, { backgroundColor: inputBackgroundColor, color: textColor, borderColor: inputBorderColor }]}
            placeholder="Email"
            value={loginEmail}
            onChangeText={setLoginEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
            placeholderTextColor={inputBorderColor}
          />
          <TextInput
            style={[styles.input, { backgroundColor: inputBackgroundColor, color: textColor, borderColor: inputBorderColor }]}
            placeholder="Пароль"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!loading}
            placeholderTextColor={inputBorderColor}
          />
        </>
      )}

      <TouchableOpacity
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={isLoginMode ? handleLogin : handleRegister}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>
            {isLoginMode ? 'Войти' : 'Зарегистрироваться'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.switchButton}
        onPress={() => setIsLoginMode(!isLoginMode)}
        disabled={loading || guestLoading}
      >
        <Text style={styles.switchButtonText}>
          {isLoginMode
            ? 'Нет аккаунта? Зарегистрироваться'
            : 'Уже есть аккаунт? Войти'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.guestButton, guestLoading && styles.guestButtonDisabled]}
        onPress={handleGuestLogin}
        disabled={loading || guestLoading}
      >
        {guestLoading ? (
          <ActivityIndicator color="#2f95dc" />
        ) : (
          <Text style={styles.guestButtonText}>Войти как гость</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 40,
  },
  input: {
    width: '100%',
    height: 50,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 15,
    fontSize: 16,
  },
  pickerInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerInputText: {
    fontSize: 16,
  },
  pickerArrow: {
    fontSize: 12,
    marginRight: 5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '85%',
    maxHeight: 300,
    borderRadius: 8,
    overflow: 'hidden',
  },
  pickerItem: {
    padding: 15,
    borderBottomWidth: 1,
  },
  pickerItemText: {
    fontSize: 16,
  },
  pickerContainer: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 15,
    overflow: 'hidden',
  },
  picker: {
    width: '100%',
    height: 50,
  },
  button: {
    width: '100%',
    height: 50,
    backgroundColor: '#2f95dc',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    backgroundColor: '#99c9e6',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  switchButton: {
    marginTop: 20,
  },
  switchButtonText: {
    color: '#2f95dc',
    fontSize: 16,
  },
  guestButton: {
    width: '100%',
    height: 50,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2f95dc',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    backgroundColor: 'transparent',
  },
  guestButtonDisabled: {
    borderColor: '#99c9e6',
  },
  guestButtonText: {
    color: '#2f95dc',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
