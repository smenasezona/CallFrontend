'use client';

import { useState } from 'react';
import Button, { ButtonLink } from '../components/Button';
import CopyLink from '../components/CopyLink';
import Logo from '../components/Logo';
import { apiPost, errorMessage } from '../lib/http';
import { useTranslations } from '../lib/i18n';
import { displayLink } from '../lib/links';
import type { CreateRoomResponse } from '../lib/types';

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
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh px-4 py-8">
      <div className="mx-auto w-full max-w-[960px]">
        <Logo />

        <div className="mt-16 max-w-xl">
          <h1 className="text-[40px] font-medium leading-[1.2] tracking-[-0.02em]">{t('title')}</h1>
          <p className="mt-4 text-base leading-[22px]">{t('lead')}</p>

          {!created ? (
            <div className="mt-8">
              <Button onClick={create} disabled={busy}>
                {busy ? t('creating') : t('create')}
              </Button>
            </div>
          ) : (
            <div className="mt-8 rounded border border-line bg-canvas p-6">
              <div className="text-sm text-ink-slate">{t('linkLabel')}</div>
              <div className="mt-2 break-all text-base">{displayLink(created.link)}</div>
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
            <p className="mt-4 rounded border border-line px-4 py-3 text-sm text-danger">{error}</p>
          ) : null}

          <p className="mt-8 text-sm text-ink-muted">{t('note')}</p>
        </div>
      </div>
    </main>
  );
}
