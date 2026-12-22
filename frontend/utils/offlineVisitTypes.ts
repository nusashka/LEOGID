export type PackageAsset = { path: string; mime: string; size: number };

export type VisitManifest = {
  zoo_id: number;
  zoo_name: string;
  age_category_id: number;
  media_bytes: number;
  stops: {
    animal_id: number;
    name: string;
    text: string | null;
    image: PackageAsset | null;
    audio: PackageAsset | null;
  }[];
};

export type SavedVisit = {
  id: string;
  zooId: number;
  zooName: string;
  ageCategoryId: number;
  savedAt: string;
  bytes: number;
  stops: {
    animalId: number;
    name: string;
    text: string | null;
    image: string | null;
    audio: string | null;
  }[];
};

export function formatVisitSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
}
