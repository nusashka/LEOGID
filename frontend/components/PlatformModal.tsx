import React, { useEffect } from 'react';
import {
  BackHandler,
  Modal,
  Platform,
  StyleSheet,
  View,
  type ModalProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type PlatformModalProps = Omit<ModalProps, 'visible'> & {
  visible: boolean;
  inlineStyle?: StyleProp<ViewStyle>;
};

export function PlatformModal({
  visible,
  children,
  inlineStyle,
  ...modalProps
}: PlatformModalProps) {
  const { onRequestClose } = modalProps;

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible || !onRequestClose) {
      return undefined;
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestClose(undefined as never);
      return true;
    });

    return () => {
      subscription.remove();
    };
  }, [visible, onRequestClose]);

  if (Platform.OS === 'android') {
    if (!visible) {
      return null;
    }

    return (
      <View style={[styles.androidInlineModal, inlineStyle]}>
        {children}
      </View>
    );
  }

  return (
    <Modal visible={visible} {...modalProps}>
      {children}
    </Modal>
  );
}

const styles = StyleSheet.create({
  androidInlineModal: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
  },
});
