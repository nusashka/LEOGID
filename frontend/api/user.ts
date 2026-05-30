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

export async function fetchMe(): Promise<UserProfile> {
    return apiRequest<UserProfile>('/user/me/');
}

export async function fetchCurrentAgeCategoryId(): Promise<number | null> {
    if (await isGuestSession()) {
        return getGuestAgeCategoryId();
    }

    try {
        const user = await fetchMe();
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
    return apiRequest<UserProfile>('/user/', {
        method: 'PUT',
        body: JSON.stringify(data),
    });
}
