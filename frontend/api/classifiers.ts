import { apiRequest } from '@/api/apiClient';

interface ClassifierItem {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface AgeCategory {
  id: number;
  code: string;
  label: string;
  description: string | null;
}

const compareAgeCategories = (a: ClassifierItem, b: ClassifierItem) => {
  const aCode = Number(a.code);
  const bCode = Number(b.code);

  if (Number.isFinite(aCode) && Number.isFinite(bCode)) {
    return aCode - bCode;
  }

  return a.code.localeCompare(b.code, 'ru');
};

export async function fetchAgeCategories(): Promise<AgeCategory[]> {
  const items = await apiRequest<ClassifierItem[]>('/classifiers/AgeCategory', {
    skipAuth: true,
  });

  return [...items].sort(compareAgeCategories).map((item) => ({
    id: item.id,
    code: item.code,
    label: item.name,
    description: item.description,
  }));
}
