import { apiRequest } from '@/api/apiClient';
import { getGuestAgeCategoryId, isGuestSession } from '@/api/auth';

export interface UserProfile {
    id: number;
    email: string;
    username: string;
    age_category_id: number | null;
}

interface ClassifierItem {
    id: number;
    code: string;
    name: string | null;
    description: string | null;
}

let cachedUserAgeCategoryId: number | null | undefined;

export function getCachedUserAgeCategoryId(): number | null | undefined {
    return cachedUserAgeCategoryId;
}

function cacheUserAgeCategory(profile: UserProfile, fallback?: number): void {
    cachedUserAgeCategoryId = profile.age_category_id ?? fallback ?? null;
}

export async function fetchMe(): Promise<UserProfile> {
    const user = await apiRequest<UserProfile>('/user/me/');
    cacheUserAgeCategory(user);
    return user;
}

export async function fetchCurrentAgeCategoryId(): Promise<number | null> {
    if (await isGuestSession()) {
        return getGuestAgeCategoryId();
    }

    try {
        const user = await fetchMe();
        cacheUserAgeCategory(user);
        return user.age_category_id;
    } catch {
        return getGuestAgeCategoryId();
    }
}

export async function fetchAgeCategoryName(id: number): Promise<string> {
    const item = await apiRequest<ClassifierItem>(`/classifiers/AgeCategory/${id}`);
    return item.name ?? 'Не указана';
}

export async function updateUser(data: { username?: string; age_category_id?: number }): Promise<UserProfile> {
    const user = await apiRequest<UserProfile>('/user/', {
        method: 'PUT',
        body: JSON.stringify(data),
    });
    cacheUserAgeCategory(user, data.age_category_id);
    return user;
}
