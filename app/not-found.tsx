import { ButtonLink } from '../components/Button';
import CardScreen from '../components/CardScreen';
import MascotCue from '../components/MascotCue';
import { getTranslations } from '../lib/i18n';

// Один экран 404 на всё приложение: notFound() из /[roomId] и любой чужой путь.
export default function NotFound() {
  const t = getTranslations('NotFound');
  const common = getTranslations('Common');
  return (
    <CardScreen title={t('title')}>
      <MascotCue event={{ type: 'lost' }} />
      <p className="mt-4 text-base leading-[22px]">{t('text')}</p>
      <div className="mt-6 border-t border-line pt-6">
        <ButtonLink href="/" variant="brand">
          {common('createOwn')}
        </ButtonLink>
      </div>
    </CardScreen>
  );
}
