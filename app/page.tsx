'use client';

import {
  ChatBubbleLeftRightIcon,
  CursorArrowRaysIcon,
  SparklesIcon,
  UserGroupIcon,
} from '@heroicons/react/24/solid';
import { useState, type ComponentType, type SVGProps } from 'react';
import Button, { ButtonLink } from '../components/Button';
import CopyLink from '../components/CopyLink';
import Logo from '../components/Logo';
import { apiPost, errorMessage } from '../lib/http';
import { useTranslations, type Dictionary } from '../lib/i18n';
import { displayLink } from '../lib/links';
import { emitMascot } from '../lib/mascot-events';
import type { CreateRoomResponse } from '../lib/types';

type HomeKey = keyof Dictionary['Home'];

const FEATURES: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: HomeKey;
  text: HomeKey;
}[] = [
  { icon: CursorArrowRaysIcon, title: 'noAccountTitle', text: 'noAccountText' },
  { icon: UserGroupIcon, title: 'participantsTitle', text: 'participantsText' },
  { icon: ChatBubbleLeftRightIcon, title: 'chatTitle', text: 'chatText' },
  { icon: SparklesIcon, title: 'recordingTitle', text: 'recordingText' },
];

export default function CreateMeetingPage() {
  const t = useTranslations('Home');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateRoomResponse | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      setCreated(await apiPost<CreateRoomResponse>('/api/rooms'));
      emitMascot({ type: 'created' });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh px-4 sm:px-8">
      <div className="mx-auto w-full max-w-[1120px]">
        <header className="flex h-20 items-center">
          <Logo />
        </header>

        <section className="py-16 sm:py-24">
          <div className="text-sm font-medium tracking-[-0.01em] text-ink-slate">
            {t('eyebrow')}
          </div>
          <h1 className="mt-4 max-w-[880px] text-hero-sm sm:text-hero">{t('title')}</h1>
          <p className="mt-6 max-w-xl text-base leading-[22px]">{t('lead')}</p>

          {!created ? (
            <div className="mt-10">
              <Button variant="brand" size="lg" onClick={create} disabled={busy}>
                {busy ? t('creating') : t('create')}
              </Button>
            </div>
          ) : (
            <div className="mt-10 max-w-xl rounded border border-line bg-canvas p-6">
              <div className="text-sm font-medium text-ink-slate">{t('linkLabel')}</div>
              <div className="mt-2 break-all text-h3">{displayLink(created.link)}</div>
              <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-6">
                <CopyLink value={created.link} />
                <ButtonLink href={`/${created.room_id}`}>{t('enter')}</ButtonLink>
              </div>
              <button
                type="button"
                onClick={() => setCreated(null)}
                className="mt-6 text-sm text-action hover:text-action-hover"
              >
                {t('createAnother')}
              </button>
            </div>
          )}

          {error ? (
            <p className="mt-4 max-w-xl rounded border border-line px-4 py-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
        </section>

        <section className="grid gap-8 border-t border-line py-16 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <div className="flex h-10 w-10 items-center justify-center rounded bg-canvas-muted">
                <Icon className="h-5 w-5 text-ink-slate" aria-hidden />
              </div>
              <h2 className="mt-4 text-h3">{t(title)}</h2>
              <p className="mt-2 text-base leading-[22px] text-ink-slate">{t(text)}</p>
            </div>
          ))}
        </section>

        <footer className="border-t border-line py-8 text-sm text-ink-muted">{t('note')}</footer>
      </div>
    </main>
  );
}
