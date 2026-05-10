import polyglotI18nProvider from 'ra-i18n-polyglot';
import russianMessages from 'ra-language-russian';

const messages = {
  ...russianMessages,
  resources: {
    zoo: { name: 'Зоопарк |||| Зоопарки' },
    animals: { name: 'Животное |||| Животные' },
    characteristics: { name: 'Характеристика |||| Характеристики' },
    descriptions: { name: 'Описание |||| Описания' },
    audio: { name: 'Аудио |||| Аудио' },
    photos: { name: 'Фото |||| Фото' },
    quizzes: { name: 'Викторина |||| Викторины' },
    questions: { name: 'Вопрос |||| Вопросы' },
    ageCategories: { name: 'Возрастная категория |||| Возрастные категории' },
    cities: { name: 'Город |||| Города' },
    streets: { name: 'Улица |||| Улицы' },
    houses: { name: 'Дом |||| Дома' },
    kinds: { name: 'Вид |||| Виды' },
    questionTypes: { name: 'Тип вопроса |||| Типы вопросов' },
  },
};

export const i18nProvider = polyglotI18nProvider(() => messages, 'ru');
