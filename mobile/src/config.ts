import Constants from 'expo-constants';

/** The Hoodie website the app talks to. Override with EXPO_PUBLIC_API_URL when testing against a dev server. */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ||
  'https://hoodie.services'
).replace(/\/+$/, '');

export const COLORS = {
  brand: '#17d982',
  brandDark: '#0e8a52',
  ink: '#04291b',
  muted: '#5b6b63',
  line: '#e3e7e5',
  bg: '#f5f7f6',
  white: '#ffffff',
  error: '#b42318',
  errorBg: '#fdecea',
};
