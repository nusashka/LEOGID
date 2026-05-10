import type { RefObject } from 'react';
import {
  Keyboard,
  TextInput,
  type TextInputProps,
} from 'react-native';

type TextInputRef = RefObject<TextInput | null>;

interface EnterNavigationOptions {
  currentRef?: TextInputRef;
  nextRef?: TextInputRef;
}

export function getEnterNavigationProps({
  currentRef,
  nextRef,
}: EnterNavigationOptions = {}): Pick<TextInputProps, 'returnKeyType' | 'blurOnSubmit' | 'onSubmitEditing'> {
  const hasNextInput = Boolean(nextRef);

  return {
    returnKeyType: hasNextInput ? 'next' : 'done',
    blurOnSubmit: !hasNextInput,
    onSubmitEditing: () => {
      if (nextRef?.current) {
        nextRef.current.focus();
        return;
      }

      currentRef?.current?.blur();
      Keyboard.dismiss();
    },
  };
}
