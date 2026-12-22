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
import type { LayoutProps } from 'react-admin';
import { Layout, Menu } from 'react-admin';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';

function AppMenu() {
  return (
    <Menu>
      <Menu.DashboardItem />
      <Menu.Item to="/animals" primaryText="Животные" leftIcon={<PetsIcon />} />
      <Menu.Item to="/zoo" primaryText="Зоопарки" leftIcon={<StorefrontIcon />} />
      <Menu.Item to="/characteristics" primaryText="Характеристики" leftIcon={<CategoryIcon />} />
      <Menu.Item to="/descriptions" primaryText="Описания" leftIcon={<DescriptionIcon />} />
      <Menu.Item to="/audio" primaryText="Аудио" leftIcon={<AudiotrackIcon />} />
      <Menu.Item to="/photos" primaryText="Фото" leftIcon={<PhotoLibraryIcon />} />
      <Menu.Item to="/quizzes" primaryText="Викторины" leftIcon={<QuizIcon />} />
      <Menu.Item to="/questions" primaryText="Вопросы" leftIcon={<HelpOutlineIcon />} />
      <Menu.Item to="/content-quality" primaryText="Качество контента" leftIcon={<FactCheckOutlinedIcon />} />
      <Menu.Item to="/ageCategories" primaryText="Возрастные категории" leftIcon={<TagIcon />} />
      <Menu.Item to="/kinds" primaryText="Виды" leftIcon={<TagIcon />} />
      <Menu.Item to="/questionTypes" primaryText="Типы вопросов" leftIcon={<TagIcon />} />
      <Menu.Item to="/cities" primaryText="Города" leftIcon={<LocationCityIcon />} />
      <Menu.Item to="/streets" primaryText="Улицы" leftIcon={<LocationCityIcon />} />
      <Menu.Item to="/houses" primaryText="Дома" leftIcon={<LocationCityIcon />} />
    </Menu>
  );
}

export function AppLayout(props: LayoutProps) {
  return <Layout {...props} menu={AppMenu} />;
}
