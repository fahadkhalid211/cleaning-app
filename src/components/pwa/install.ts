'use client';

import { useSyncExternalStore } from 'react';

/** Chrome's install event (not in the TypeScript DOM types). */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
declare global {
  interface Window {
    __hdInstall?: InstallEvent | null;
  }
}

/** How this visitor can install: one tap, by hand on iPhone or Android, or not at all. */
export type InstallMode = 'none' | 'prompt' | 'ios' | 'android';

function readMode(): InstallMode {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone || matchMedia('(display-mode: standalone)').matches || '__hdInstalled' in window) return 'none';
  if (window.__hdInstall) return 'prompt';
  const ua = navigator.userAgent;
  // iPads say they are Macs; only the touch screen gives them away.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : 'none';
}

function subscribe(onChange: () => void) {
  window.addEventListener('hd-install', onChange);
  return () => window.removeEventListener('hd-install', onChange);
}

export const useInstallMode = () => useSyncExternalStore(subscribe, readMode, () => 'none' as InstallMode);

/** Opens the browser's own install dialog. Chrome allows each event to be used once. */
export async function promptInstall() {
  const e = window.__hdInstall;
  if (!e) return;
  window.__hdInstall = null;
  await e.prompt();
  await e.userChoice;
  window.dispatchEvent(new Event('hd-install'));
}
