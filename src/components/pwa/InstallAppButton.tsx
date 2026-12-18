'use client';

import { useState } from 'react';
import { EllipsisVertical, MonitorSmartphone, Share, SquarePlus } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Modal } from '@/components/ui';
import { promptInstall, useInstallMode } from './install';

/**
 * "Install app". One tap where the browser supports it; otherwise it shows the two steps for
 * iPhone or Android. Hidden when already installed or when the device can't install.
 */
export function InstallAppButton({ className }: { className: string }) {
  const { locale } = useI18n();
  const cn = locale === 'cn';
  const mode = useInstallMode();
  const [help, setHelp] = useState(false);
  if (mode === 'none') return null;

  const steps =
    mode === 'ios'
      ? [
          { icon: Share, text: cn ? '在 Safari 中点击“分享”按钮。' : 'In Safari, tap the Share button.' },
          { icon: SquarePlus, text: cn ? '选择“添加到主屏幕”，然后点击“添加”。' : 'Choose “Add to Home Screen”, then tap Add.' },
        ]
      : [
          { icon: EllipsisVertical, text: cn ? '打开浏览器菜单。' : 'Open your browser’s menu.' },
          { icon: SquarePlus, text: cn ? '选择“安装应用”或“添加到主屏幕”。' : 'Choose “Install app” or “Add to Home screen”.' },
        ];

  return (
    <>
      <button type="button" className={className} onClick={() => (mode === 'prompt' ? promptInstall() : setHelp(true))}>
        <MonitorSmartphone className="size-5 shrink-0" aria-hidden /> {cn ? '安装应用' : 'Install app'}
      </button>
      <Modal open={help} onClose={() => setHelp(false)} title={cn ? '安装 Hoodie 应用' : 'Install the Hoodie app'}>
        <ol className="space-y-3 text-ink">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={text} className="flex items-center gap-4 rounded-2xl bg-soft p-4 text-left font-medium">
              <Icon className="size-6 shrink-0 text-brand-strong" aria-hidden />
              <span>
                {i + 1}. {text}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-left text-sm text-muted">
          {cn
            ? '如果您是在微信、WhatsApp 等应用内打开本页，请先用浏览器打开。'
            : 'Opened this from WhatsApp, Instagram or another app? Open it in your browser first.'}
        </p>
      </Modal>
    </>
  );
}
