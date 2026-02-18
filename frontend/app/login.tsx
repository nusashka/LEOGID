import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';

import { Text, View } from '@/components/Themed';
import { login, register, saveToken } from '@/api/auth';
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

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [email, setEmail] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [ageCategoryId, setAgeCategoryId] = useState(1);

  const handleLogin = async () => {
    if (!username || !password) {
      Alert.alert('Ошибка', 'Введите логин и пароль');
      return;
    }

    setLoading(true);
    try {
      const response = await login({ username, password });
      await saveToken(response.access_token);
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось войти');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!email || !regUsername || !regPassword) {
      Alert.alert('Ошибка', 'Заполните все поля');
      return;
    }

    setLoading(true);
    try {
      await register({
        email,
        password: regPassword,
        username: regUsername,
        age_category_id: ageCategoryId,
      });
      router.replace('/(tabs)');
    } catch (error) {
      Alert.alert('Ошибка', error instanceof Error ? error.message : 'Не удалось зарегистрироваться');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{isLoginMode ? 'Вход' : 'Регистрация'}</Text>

      {!isLoginMode && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Имя пользователя"
            value={regUsername}
            onChangeText={setRegUsername}
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Пароль"
            value={regPassword}
            onChangeText={setRegPassword}
            secureTextEntry
            editable={!loading}
          />
          {Platform.OS === 'ios' ? (
            <Picker
              selectedValue={ageCategoryId}
              onValueChange={setAgeCategoryId}
              style={styles.picker}
              enabled={!loading}
            >
              {AGE_CATEGORIES.map((cat) => (
                <Picker.Item key={cat.id} label={cat.label} value={cat.id} />
              ))}
            </Picker>
          ) : (
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={ageCategoryId}
                onValueChange={setAgeCategoryId}
                style={styles.picker}
                enabled={!loading}
              >
                {AGE_CATEGORIES.map((cat) => (
                  <Picker.Item key={cat.id} label={cat.label} value={cat.id} />
                ))}
              </Picker>
            </View>
          )}
        </>
      )}

      {isLoginMode && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Логин"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Пароль"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!loading}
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
        disabled={loading}
      >
        <Text style={styles.switchButtonText}>
          {isLoginMode
            ? 'Нет аккаунта? Зарегистрироваться'
            : 'Уже есть аккаунт? Войти'}
        </Text>
      </TouchableOpacity>
    </View>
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
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 15,
    fontSize: 16,
  },
  pickerContainer: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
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
});
