import React from 'react';
import {
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { Text, View } from './Themed';
import { API_URL } from '@/constants/Config';

import { Animal } from '@/types/animal';


interface AnimalDetailModalProps {
  animal: Animal | null;
  visible: boolean;
  onClose: () => void;
}

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

const getAnimalIconUrl = (filename: string | null) => {
  if (!filename) return null;
  return `${API_URL}/uploads/animal_icons/${filename}`;
};

export const AnimalDetailModal: React.FC<AnimalDetailModalProps> = ({ animal, visible, onClose }) => {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        {animal && (
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {animal.icon_filepath ? (
                <Image
                  source={{ uri: getAnimalIconUrl(animal.icon_filepath)! }}
                  style={styles.modalHeroIcon}
                />
              ) : (
                <View style={[styles.modalHeroIcon, styles.iconPlaceholder]} />
              )}

              <Text style={styles.modalTitle}>{animal.name}</Text>
              <Text style={styles.modalSubtitle}>
                {typeof animal.kind === 'object' ? animal.kind.name : animal.kind}
              </Text>

              <View style={styles.modalZooInfo}>
                 <Text style={styles.label}>Зоопарк:</Text>
                 <Text style={styles.value}>{animal.zoo?.name || 'Н/Д'}</Text>
                 {animal.zoo?.city && (
                   <Text style={styles.value}>{animal.zoo.city.name}</Text>
                 )}
              </View>

              {animal.description_short ? (
                <>
                  <Text style={styles.label}>Описание:</Text>
                  <Text style={styles.value}>{animal.description_short}</Text>
                </>
              ) : null}

              {animal.description && Object.keys(animal.description).length > 0 ? (
                  <>
                      <Text style={styles.label}>Характеристики:</Text>
                      {Object.entries(animal.description).map(([key, value]) => (
                          <View key={key} style={styles.descRow}>
                              <Text style={styles.descKey}>{key}:</Text>
                              <Text style={styles.descValue}>{String(value)}</Text>
                          </View>
                      ))}
                  </>
              ) : null}

              <Text style={styles.modalDate}>
                Добавлено: {formatDate(animal.created_at)}
              </Text>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
              >
                <Text style={styles.closeButtonText}>Закрыть</Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        )}
      </Pressable>
    </Modal>

  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '85%',
    backgroundColor: '#fff',
    borderRadius: 25,
    padding: 24,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalHeroIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignSelf: 'center',
    marginBottom: 16,
  },
  iconPlaceholder: {
    backgroundColor: '#f0f0f0',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 4,
    color: '#000',
  },
  modalSubtitle: {
    fontSize: 18,
    color: '#888',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalZooInfo: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 15,
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#444',
    marginTop: 12,
    marginBottom: 4,
  },
  value: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
  },
  descRow: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4,
  },
  descKey: {
    fontWeight: '600',
    marginRight: 8,
    color: '#555',
  },
  descValue: {
    flex: 1,
    color: '#444',
  },
  modalDate: {
    fontSize: 12,
    color: '#ccc',
    textAlign: 'center',
    marginTop: 20,
  },
  closeButton: {
    backgroundColor: '#2f95dc',
    borderRadius: 15,
    padding: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  closeButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
