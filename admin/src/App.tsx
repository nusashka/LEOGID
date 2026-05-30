import AudiotrackIcon from '@mui/icons-material/Audiotrack';
import CategoryIcon from '@mui/icons-material/Category';
import DescriptionIcon from '@mui/icons-material/Description';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import PetsIcon from '@mui/icons-material/Pets';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibrary';
import QuizIcon from '@mui/icons-material/Quiz';
import StorefrontIcon from '@mui/icons-material/Storefront';
import TagIcon from '@mui/icons-material/Tag';
import { OpenApiAdmin, openApiDataProvider } from '@api-platform/admin';
import type { ThemeOptions } from '@mui/material/styles';
import { Notification, Resource } from 'react-admin';
import { API_URL, OPENAPI_URL } from './config';
import { Dashboard } from './components/Dashboard';
import { AppLayout } from './components/Layout';
import { LoginPage } from './components/LoginPage';
import { authProvider } from './providers/authProvider';
import { leogidDataProvider } from './providers/leogidDataProvider';
import { i18nProvider } from './i18nProvider';
import {
  AnimalCreate,
  AnimalEdit,
  AnimalList,
  AnimalShow,
} from './resources/animals';
import {
  AudioCreate,
  AudioEdit,
  AudioList,
  AudioShow,
} from './resources/audio';
import {
  CharacteristicCreate,
  CharacteristicEdit,
  CharacteristicList,
  CharacteristicShow,
} from './resources/characteristics';
import {
  ClassifierCreate,
  ClassifierEdit,
  ClassifierList,
  ClassifierShow,
} from './resources/classifiers';
import {
  DescriptionCreate,
  DescriptionEdit,
  DescriptionList,
  DescriptionShow,
} from './resources/descriptions';
import { PhotoCreate, PhotoList, PhotoShow } from './resources/photos';
import {
  QuestionCreate,
  QuestionEdit,
  QuestionList,
  QuestionShow,
} from './resources/questions';
import { QuizCreate, QuizEdit, QuizList, QuizShow } from './resources/quizzes';
import { ZooCreate, ZooEdit, ZooList, ZooShow } from './resources/zoo';

const theme: ThemeOptions = {
  palette: {
    primary: {
      main: '#176b87',
      light: '#dff2f7',
      dark: '#0f4455',
    },
    secondary: {
      main: '#6a7d39',
    },
    background: {
      default: '#f5f6f8',
    },
  },
  shape: {
    borderRadius: 8,
  },
  typography: {
    fontFamily: 'Inter, Roboto, Arial, sans-serif',
    h4: {
      letterSpacing: 0,
    },
    h5: {
      letterSpacing: 0,
    },
  },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
        },
      },
    },
  },
};

const dataProvider = openApiDataProvider({
  entrypoint: API_URL,
  docEntrypoint: OPENAPI_URL,
  dataProvider: leogidDataProvider,
});

function AdminNotification() {
  return <Notification autoHideDuration={10000} />;
}

export default function App() {
  return (
    <OpenApiAdmin
      entrypoint={API_URL}
      docEntrypoint={OPENAPI_URL}
      dataProvider={dataProvider}
      authProvider={authProvider}
      i18nProvider={i18nProvider}
      dashboard={Dashboard}
      loginPage={LoginPage}
      layout={AppLayout}
      notification={AdminNotification}
      theme={theme}
      title="LEOGID Admin"
      requireAuth
    >
      <Resource
        name="animals"
        list={AnimalList}
        show={AnimalShow}
        create={AnimalCreate}
        edit={AnimalEdit}
        icon={PetsIcon}
        recordRepresentation="name"
        options={{ label: 'Животные' }}
      />
      <Resource
        name="zoo"
        list={ZooList}
        show={ZooShow}
        create={ZooCreate}
        edit={ZooEdit}
        icon={StorefrontIcon}
        recordRepresentation="name"
        options={{ label: 'Зоопарки' }}
      />
      <Resource
        name="characteristics"
        list={CharacteristicList}
        show={CharacteristicShow}
        create={CharacteristicCreate}
        edit={CharacteristicEdit}
        icon={CategoryIcon}
        recordRepresentation="name"
        options={{ label: 'Характеристики' }}
      />
      <Resource
        name="descriptions"
        list={DescriptionList}
        show={DescriptionShow}
        create={DescriptionCreate}
        edit={DescriptionEdit}
        icon={DescriptionIcon}
        recordRepresentation="name"
        options={{ label: 'Описания' }}
      />
      <Resource
        name="audio"
        list={AudioList}
        show={AudioShow}
        create={AudioCreate}
        edit={AudioEdit}
        icon={AudiotrackIcon}
        recordRepresentation="name"
        options={{ label: 'Аудио' }}
      />
      <Resource
        name="photos"
        list={PhotoList}
        show={PhotoShow}
        create={PhotoCreate}
        icon={PhotoLibraryIcon}
        recordRepresentation="filename"
        options={{ label: 'Фото' }}
      />
      <Resource
        name="quizzes"
        list={QuizList}
        show={QuizShow}
        create={QuizCreate}
        edit={QuizEdit}
        icon={QuizIcon}
        recordRepresentation="title"
        options={{ label: 'Викторины' }}
      />
      <Resource
        name="questions"
        list={QuestionList}
        show={QuestionShow}
        create={QuestionCreate}
        edit={QuestionEdit}
        icon={HelpOutlineIcon}
        recordRepresentation="text"
        options={{ label: 'Вопросы' }}
      />
      <Resource
        name="ageCategories"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={TagIcon}
        recordRepresentation="name"
        options={{ label: 'Возрастные категории' }}
      />
      <Resource
        name="kinds"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={TagIcon}
        recordRepresentation="name"
        options={{ label: 'Виды' }}
      />
      <Resource
        name="questionTypes"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={TagIcon}
        recordRepresentation="name"
        options={{ label: 'Типы вопросов' }}
      />
      <Resource
        name="cities"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={LocationCityIcon}
        recordRepresentation="name"
        options={{ label: 'Города' }}
      />
      <Resource
        name="streets"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={LocationCityIcon}
        recordRepresentation="name"
        options={{ label: 'Улицы' }}
      />
      <Resource
        name="houses"
        list={ClassifierList}
        show={ClassifierShow}
        create={ClassifierCreate}
        edit={ClassifierEdit}
        icon={LocationCityIcon}
        recordRepresentation="name"
        options={{ label: 'Дома' }}
      />
    </OpenApiAdmin>
  );
}
