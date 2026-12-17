import * as SecureStore from 'expo-secure-store';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { API_URL } from './config';
import type { Job, Kind, MediaItem, Me, Phase } from './types';

const TOKEN_KEY = 'hoodie_staff_token';
const USER_KEY = 'hoodie_staff_user';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

export async function loadSession(): Promise<Me | null> {
  token = await SecureStore.getItemAsync(TOKEN_KEY);
  const raw = await SecureStore.getItemAsync(USER_KEY);
  if (!token || !raw) return null;
  try {
    return JSON.parse(raw) as Me;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(init.auth !== false && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach Hoodie. Check your internet connection and try again.');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401 && init.auth !== false) onUnauthorized?.();
    throw new ApiError(res.status, data.error ?? 'Something went wrong. Please try again.');
  }
  return data;
}

/** Same email and password as the website's staff login. */
export async function login(email: string, password: string): Promise<Me> {
  const r = await request<{ token: string; user: Me }>('/api/auth/mobile-login', { method: 'POST', body: { email, password }, auth: false });
  token = r.token;
  await SecureStore.setItemAsync(TOKEN_KEY, r.token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(r.user));
  return r.user;
}

export async function logout() {
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } catch {
    /* signing out locally is enough */
  }
  token = null;
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_KEY);
}

export const getJobs = () => request<{ today: string; jobs: Job[] }>('/api/cleaner/jobs');

export const advanceJob = (ref: string, status: string) =>
  request<{ ok: true }>(`/api/cleaner/jobs/${ref}`, { method: 'PATCH', body: { status } });

export const getMedia = (ref: string) => request<{ media: MediaItem[] }>(`/api/cleaner/jobs/${ref}/media`);

/**
 * Sends one captured file straight from the app's own camera cache. Name, email and address are not
 * sent: the server takes them from the signed-in account and the booking.
 */
export async function uploadMedia(ref: string, fileUri: string, phase: Phase, kind: Kind, capturedAt: Date): Promise<MediaItem> {
  const url = `${API_URL}/api/cleaner/jobs/${ref}/media?phase=${phase}&kind=${kind}&capturedAt=${encodeURIComponent(capturedAt.toISOString())}`;
  const res = await FileSystem.uploadAsync(url, fileUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': kind === 'photo' ? 'image/jpeg' : 'video/mp4',
      'X-Device': `${Platform.OS} ${String(Platform.Version)}`.slice(0, 60),
    },
  }).catch(() => {
    throw new ApiError(0, 'The upload did not go through. Check your connection and try again.');
  });
  const data = JSON.parse(res.body || '{}') as { error?: string; media?: MediaItem };
  if (res.status === 401) onUnauthorized?.();
  if (res.status < 200 || res.status >= 300 || !data.media) throw new ApiError(res.status, data.error ?? 'The upload failed. Please try again.');
  return data.media;
}
