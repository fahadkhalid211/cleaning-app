import Constants from 'expo-constants';

/** The Hoodie website the app talks to. Override with EXPO_PUBLIC_API_URL when testing against a dev server. */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ||
  'https://hoodie.services'
).replace(/\/+$/, '');

export const COLORS = {
  brand: '#f7fb06',
  brandDark: '#b80566',
  ink: '#2a0a1e',
  muted: '#6a4a5d',
  line: '#eedfe8',
  bg: '#fffbfd',
  white: '#ffffff',
  success: '#067a50',
  error: '#b42318',
  errorBg: '#fdecea',
};
