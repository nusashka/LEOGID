import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { getEnterNavigationProps } from '@/utils/inputNavigation';

type CodeInputState = 'default' | 'active' | 'filled' | 'error' | 'success';

interface AuthCodeInputProps {
  value: string;
  displayValue?: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  status?: 'default' | 'error' | 'success';
}

export function AuthCodeInput({
  value,
  displayValue,
  onChange,
  length = 6,
  disabled = false,
  status = 'default',
}: AuthCodeInputProps) {
  const inputRef = useRef<TextInput>(null);
  const cursorOpacity = useRef(new Animated.Value(1)).current;
  const sanitizedValue = useMemo(
    () => value.replace(/\D/g, '').slice(0, length),
    [length, value]
  );
  const sanitizedDisplayValue = useMemo(
    () => (displayValue ?? value).replace(/\D/g, '').slice(0, length),
    [displayValue, length, value]
  );

  useEffect(() => {
    if (sanitizedValue !== value) {
      onChange(sanitizedValue);
    }
  }, [onChange, sanitizedValue, value]);

  useEffect(() => {
    const isCursorVisible = status === 'default' && sanitizedValue.length < length && !disabled;

    if (!isCursorVisible) {
      cursorOpacity.stopAnimation();
      cursorOpacity.setValue(0);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => {
      animation.stop();
      cursorOpacity.stopAnimation();
    };
  }, [cursorOpacity, disabled, length, sanitizedValue.length, status]);

  const focusInput = () => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  };

  return (
    <TouchableOpacity activeOpacity={1} onPress={focusInput}>
      <View style={styles.container}>
        {Array.from({ length }).map((_, index) => {
          const digit = sanitizedDisplayValue[index] ?? '';
          const isActive = index === sanitizedValue.length && sanitizedValue.length < length;
          const state: CodeInputState =
            status === 'error'
              ? 'error'
              : status === 'success'
                ? 'success'
                : digit
                  ? 'filled'
                  : isActive
                    ? 'active'
                    : 'default';

          return (
            <View
              key={index}
              style={[
                styles.cell,
                state === 'active' && styles.cellActive,
                state === 'filled' && styles.cellFilled,
                state === 'error' && styles.cellError,
                state === 'success' && styles.cellSuccess,
              ]}
            >
              {digit ? (
                <Text
                  style={[
                    styles.digit,
                    state === 'error' && styles.digitError,
                    state === 'success' && styles.digitSuccess,
                  ]}
                >
                  {digit}
                </Text>
              ) : isActive && status === 'default' ? (
                <Animated.View style={[styles.cursor, { opacity: cursorOpacity }]} />
              ) : null}
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        style={styles.hiddenInput}
        value={sanitizedValue}
        onChangeText={onChange}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        editable={!disabled}
        caretHidden
        {...getEnterNavigationProps({ currentRef: inputRef })}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  cell: {
    width: 50,
    height: 64,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#D7DEE8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  cellActive: {
    borderColor: '#21C45D',
  },
  cellFilled: {
    borderColor: '#21C45D',
  },
  cellError: {
    borderColor: '#FF8A00',
  },
  cellSuccess: {
    borderColor: '#00B347',
  },
  digit: {
    fontSize: 18,
    lineHeight: 22,
    color: '#31353F',
    fontFamily: 'SNPro-SemiBold',
  },
  digitError: {
    color: '#FF8A00',
  },
  digitSuccess: {
    color: '#00B347',
  },
  cursor: {
    width: 2,
    height: 24,
    borderRadius: 999,
    backgroundColor: '#21C45D',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    width: 1,
    height: 1,
  },
});
