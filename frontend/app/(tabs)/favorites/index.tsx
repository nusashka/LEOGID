import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  StyleSheet,
  Image,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  SectionList,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Text, View } from '@/components/Themed';
import { useFavorites } from '@/context/FavoritesContext';
import { getUploadUrl } from '@/api/media';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmModal } from '@/components/ConfirmModal';
import { FadeInContent } from '@/components/FadeInContent';
import { TabAppBar } from '@/components/TabAppBar';
import { Animal, Zoo } from '@/types/animal';

type FavoriteTab = 'zoos' | 'animals';

const ANDROID_NO_RIPPLE = { color: 'transparent' };
const TAB_LIST_BOTTOM_PADDING = 112;

type QuietPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  iosActiveOpacity?: number;
};

const QuietPressable: React.FC<QuietPressableProps> = ({
  style,
  iosActiveOpacity = 0.7,
  disabled,
  ...props
}) => (
  <Pressable
    {...props}
    disabled={disabled}
    android_ripple={Platform.OS === 'android' ? ANDROID_NO_RIPPLE : undefined}
    style={({ pressed }) => [
      style,
      Platform.OS === 'ios' && pressed && !disabled ? { opacity: iosActiveOpacity } : null,
    ]}
  />
);

interface FavoriteAnimalsSection {
  key: string;
  zooName: string;
  data: Animal[];
}

const getZooGroup = (animal: Animal) => {
  const zooKey = String(animal.zoo?.id ?? animal.zoo_id ?? 'unknown');
  const zooName = animal.zoo?.name?.trim()
    || (animal.zoo_id ? `Зоопарк #${animal.zoo_id}` : 'Зоопарк не указан');

  return { zooKey, zooName };
};

const getZooIconUrl = (zoo: Zoo) => {
  return getUploadUrl(zoo.icon_url || zoo.icon_filepath, 'zoo_icons');
};

const getZooAddress = (zoo: Zoo) => {
  return [zoo.city?.name, zoo.street?.name, zoo.house?.name]
    .filter(Boolean)
    .join(', ') || 'Адрес не указан';
};

const SwipeableFavoriteZooItem = ({
  zoo,
  onOpen,
  onRequestRemove,
}: {
  zoo: Zoo,
  onOpen: (zoo: Zoo) => void,
  onRequestRemove: (zoo: Zoo) => void,
}) => {
  const iconUrl = getZooIconUrl(zoo);

  const renderRightActions = () => (
    <QuietPressable
      style={styles.deleteButton}
      iosActiveOpacity={0.6}
      onPress={() => onRequestRemove(zoo)}
    >
      <Text style={styles.deleteButtonText}>Удалить</Text>
    </QuietPressable>
  );

  return (
    <View style={styles.swipeContainer}>
      <Swipeable
        renderRightActions={renderRightActions}
        friction={2}
        rightThreshold={40}
      >
        <QuietPressable onPress={() => onOpen(zoo)} iosActiveOpacity={0.7}>
          <View style={styles.favoriteCard}>
            <View style={styles.favoriteRow}>
              {iconUrl ? (
                <Image
                  source={{ uri: iconUrl }}
                  style={[styles.favoriteIcon, styles.favoriteZooIcon]}
                />
              ) : (
                <View style={[styles.favoriteIcon, styles.favoriteZooIcon, styles.iconPlaceholder]} />
              )}
              <View style={styles.favoriteInfo}>
                <Text style={styles.favoriteName} numberOfLines={1}>{zoo.name}</Text>
                <Text style={styles.favoriteKind} numberOfLines={1}>
                  {getZooAddress(zoo)}
                </Text>
              </View>
            </View>
          </View>
        </QuietPressable>
      </Swipeable>
    </View>
  );
};

const SwipeableFavoriteItem = ({ 
  animal, 
  onOpen,
  onRequestRemove 
}: { 
  animal: Animal, 
  onOpen: (animal: Animal) => void,
  onRequestRemove: (animal: Animal) => void,
}) => {

  const renderRightActions = () => (
    <QuietPressable
      style={styles.deleteButton}
      iosActiveOpacity={0.6}
      onPress={() => onRequestRemove(animal)}
    >
      <Text style={styles.deleteButtonText}>Удалить</Text>
    </QuietPressable>
  );

  return (
    <View style={styles.swipeContainer}>
      <Swipeable
        renderRightActions={renderRightActions}
        friction={2}
        rightThreshold={40}
      >
        <QuietPressable onPress={() => onOpen(animal)} iosActiveOpacity={0.7}>
          <View style={styles.favoriteCard}>
            <View style={styles.favoriteRow}>
              {animal.icon_filepath ? (
                <Image
                  source={{ uri: getUploadUrl(animal.icon_filepath, 'animal_icons')! }}
                  style={styles.favoriteIcon}
                />
              ) : (
                <View style={[styles.favoriteIcon, styles.iconPlaceholder]} />
              )}
              <View style={styles.favoriteInfo}>
                <Text style={styles.favoriteName}>{animal.name}</Text>
                <Text style={styles.favoriteKind}>
                  {typeof animal.kind === 'object' ? animal.kind.name : animal.kind}
                </Text>
              </View>
            </View>
          </View>
        </QuietPressable>
      </Swipeable>

    </View>
  );
};

export default function FavoritesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    favorites,
    favoriteZoos,
    removeFavorite,
    removeFavoriteZoo,
    refreshFavorites,
    isGuest,
  } = useFavorites();
  const [animalToRemove, setAnimalToRemove] = useState<Animal | null>(null);
  const [zooToRemove, setZooToRemove] = useState<Zoo | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<FavoriteTab>('animals');

  const favoriteAnimalSections = useMemo<FavoriteAnimalsSection[]>(() => {
    const sectionMap = new Map<string, FavoriteAnimalsSection>();

    favorites.forEach((animal) => {
      const { zooKey, zooName } = getZooGroup(animal);
      const currentSection = sectionMap.get(zooKey);

      if (currentSection) {
        currentSection.data.push(animal);
      } else {
        sectionMap.set(zooKey, {
          key: zooKey,
          zooName,
          data: [animal],
        });
      }
    });

    return Array.from(sectionMap.values())
      .map((section) => ({
        ...section,
        data: [...section.data].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      }))
      .sort((a, b) => a.zooName.localeCompare(b.zooName, 'ru'));
  }, [favorites]);
  const favoriteAnimalsCount = favorites.length;
  const favoritesAnimationKey = activeTab === 'zoos'
    ? `zoos:${favoriteZoos.length}`
    : `animals:${favoriteAnimalsCount}:${favoriteAnimalSections.length}`;
  const scrollContentStyle = [
    styles.scrollContent,
    { paddingBottom: TAB_LIST_BOTTOM_PADDING + insets.bottom },
  ];

  useFocusEffect(
    useCallback(() => {
      refreshFavorites();
    }, [refreshFavorites])
  );

  const handleRequestRemove = (animal: Animal) => {
    setAnimalToRemove(animal);
    setZooToRemove(null);
    setIsModalVisible(true);
  };

  const handleRequestRemoveZoo = (zoo: Zoo) => {
    setZooToRemove(zoo);
    setAnimalToRemove(null);
    setIsModalVisible(true);
  };

  const handleConfirmRemove = async () => {
    if (animalToRemove) {
      const removed = await removeFavorite(animalToRemove.id);
      if (!removed) {
        Alert.alert('Ошибка', 'Не удалось удалить животное из избранного');
      }
      setAnimalToRemove(null);
      setIsModalVisible(false);
      return;
    }

    if (zooToRemove) {
      const removed = await removeFavoriteZoo(zooToRemove.id);
      if (!removed) {
        Alert.alert('Ошибка', 'Не удалось удалить зоопарк из избранного');
      }
      setZooToRemove(null);
      setIsModalVisible(false);
    }
  };

  const handleCancelRemove = () => {
    setAnimalToRemove(null);
    setZooToRemove(null);
    setIsModalVisible(false);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshFavorites();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenAnimal = (animal: Animal) => {
    router.push({
      pathname: '/animal/[id]',
      params: {
        id: animal.id.toString(),
        animalData: JSON.stringify(animal),
      },
    });
  };

  const renderFavoriteItem = ({ item }: { item: Animal }) => (
    <SwipeableFavoriteItem
      animal={item}
      onOpen={handleOpenAnimal}
      onRequestRemove={handleRequestRemove}
    />
  );

  const handleOpenZoo = (zoo: Zoo) => {
    router.push({
      pathname: '/favorites/zoos/[id]',
      params: { id: zoo.id.toString(), zooData: JSON.stringify(zoo) },
    });
  };

  const renderFavoriteZooItem = ({ item }: { item: Zoo }) => (
    <SwipeableFavoriteZooItem
      zoo={item}
      onOpen={handleOpenZoo}
      onRequestRemove={handleRequestRemoveZoo}
    />
  );

  const handleLoginPress = () => {
    router.push('/login');
  };

  const renderTabButton = (tab: FavoriteTab, label: string, count: number) => {
    const isActive = activeTab === tab;

    return (
      <QuietPressable
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        iosActiveOpacity={0.8}
        onPress={() => setActiveTab(tab)}
        style={[styles.tabButton, isActive && styles.tabButtonActive]}
      >
        <Text style={[styles.tabButtonText, isActive && styles.tabButtonTextActive]}>
          {label}
        </Text>
        <Text style={[styles.tabCount, isActive && styles.tabCountActive]}>
          {count}
        </Text>
      </QuietPressable>
    );
  };

  return (
    <View style={styles.container}>
      <TabAppBar title="Избранное" />
      {isGuest ? (
        <View style={styles.guestContent}>
          <Text style={styles.guestTitle}>Избранное доступно после входа</Text>
          <Text style={styles.guestText}>
            Чтобы добавлять в избранное нужно войти в аккаунт
          </Text>
          <QuietPressable style={styles.loginButton} onPress={handleLoginPress} iosActiveOpacity={0.8}>
            <Text style={styles.loginButtonText}>Войти</Text>
          </QuietPressable>
        </View>
      ) : (
        <>
          <View style={styles.tabsWrapper}>
            <View style={styles.tabsContainer}>
              {renderTabButton('zoos', 'Зоопарки', favoriteZoos.length)}
              {renderTabButton('animals', 'Животные', favorites.length)}
            </View>
          </View>

          {activeTab === 'zoos' ? (
            <FadeInContent triggerKey={favoritesAnimationKey}>
              <FlatList
                data={favoriteZoos}
                keyExtractor={(zoo) => zoo.id.toString()}
                renderItem={renderFavoriteZooItem}
                contentContainerStyle={scrollContentStyle}
                ListEmptyComponent={
                  <Text style={styles.emptyFavorites}>Избранных зоопарков пока нет</Text>
                }
                refreshControl={
                  <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
                }
              />
            </FadeInContent>
          ) : (
            <FadeInContent triggerKey={favoritesAnimationKey}>
              <SectionList
                sections={favoriteAnimalSections}
                keyExtractor={(animal) => animal.id.toString()}
                renderItem={renderFavoriteItem}
                stickySectionHeadersEnabled={false}
                contentContainerStyle={scrollContentStyle}
                renderSectionHeader={({ section }) => (
                  <View style={styles.zooGroupHeader}>
                    <Text style={styles.zooGroupTitle} numberOfLines={1}>
                      {section.zooName}
                    </Text>
                    <Text style={styles.zooGroupCount}>{section.data.length}</Text>
                  </View>
                )}
                ListEmptyComponent={
                  <Text style={styles.emptyFavorites}>У вас пока нет избранных животных</Text>
                }
                refreshControl={
                  <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
                }
              />
            </FadeInContent>
          )}
        </>
      )}

      <ConfirmModal
        visible={isModalVisible}
        title={animalToRemove ? 'Удаление животного' : 'Удаление зоопарка'}
        message={`Вы уверены, что хотите удалить "${animalToRemove?.name ?? zooToRemove?.name}" из избранного?`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleConfirmRemove}
        onCancel={handleCancelRemove}
      />
    </View>

  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  tabsWrapper: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#fff',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  tabButtonText: {
    color: '#666',
    fontFamily: 'SNPro-Medium',
    fontSize: 14,
  },
  tabButtonTextActive: {
    color: '#111',
    fontFamily: 'SNPro-SemiBold',
  },
  tabCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: '#e5e5e5',
    color: '#666',
    fontFamily: 'SNPro-Medium',
    fontSize: 12,
  },
  tabCountActive: {
    backgroundColor: '#F0FAF0',
    color: '#2DB744',
  },
  emptyFavorites: {
    fontSize: 16,
    color: '#888',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 40,
  },
  emptyTabContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  zooGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'transparent',
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  zooGroupTitle: {
    flex: 1,
    color: '#1f2a21',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 17,
    marginRight: 10,
  },
  zooGroupCount: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    overflow: 'hidden',
    textAlign: 'center',
    color: '#2DB744',
    backgroundColor: '#F0FAF0',
    fontFamily: 'SNPro-SemiBold',
    fontSize: 13,
  },
  guestContent: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  guestTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1f2a21',
    textAlign: 'center',
    marginBottom: 12,
  },
  guestText: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  loginButton: {
    backgroundColor: '#2DB744',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  loginButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  swipeContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  deleteButton: {
    width: 80,
    marginLeft: 10,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  deleteButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  favoriteCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(150,150,150,0.2)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  favoriteRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  favoriteIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 12,
  },
  favoriteZooIcon: {
    borderRadius: 10,
  },
  iconPlaceholder: {
    backgroundColor: 'rgba(150,150,150,0.15)',
  },
  favoriteInfo: {
    flex: 1,
  },
  favoriteName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#000',
  },
  favoriteKind: {
    fontSize: 14,
    color: '#888',
  },
});
