import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Themed';

export const visitColors = {
  green: '#08783E',
  mint: '#E8F6EB',
  ink: '#162317',
  muted: '#56645B',
  border: '#DDE8DF',
};

export function VisitAction({ title, icon, onPress, disabled = false, secondary = false }: {
  title: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, secondary && styles.secondary, (disabled || pressed) && styles.dimmed]}>
      {icon && <Ionicons name={icon} size={20} color={secondary ? visitColors.green : '#fff'} />}
      <Text style={[styles.label, secondary && styles.secondaryLabel]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 48, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderRadius: 16, backgroundColor: visitColors.green },
  secondary: { backgroundColor: visitColors.mint },
  label: { fontFamily: 'SNPro-Bold', fontSize: 16, color: '#fff', flexShrink: 1, textAlign: 'center' },
  secondaryLabel: { color: visitColors.green },
  dimmed: { opacity: 0.48 },
});
