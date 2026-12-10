'use client';

import {
  ArrowRightStartOnRectangleIcon,
  ChatBubbleLeftRightIcon,
  ComputerDesktopIcon,
  VideoCameraIcon,
  VideoCameraSlashIcon,
} from '@heroicons/react/24/solid';
import {
  ChatToggle,
  DisconnectButton,
  MediaDeviceMenu,
  StartAudio,
  TrackToggle,
  useLocalParticipant,
} from '@livekit/components-react';
import { Track, type LocalAudioTrack } from 'livekit-client';
import { saveVideoInput } from '../lib/devices';
import { useTranslations } from '../lib/i18n';
import AudioDeviceMenu from './AudioDeviceMenu';
import CaptionsButton, { TranscriptButton } from './CaptionsButton';
import MicLevelIcon from './MicLevelIcon';
import MicrophoneSlashIcon from './MicrophoneSlashIcon';
import { ReactionsButton } from './Reactions';
import RecordButton from './RecordButton';

// Иконки: Heroicons Solid, один цвет #585E6C (text/muted-secondary).
const ICON = 'h-5 w-5 shrink-0 text-ink-slate';
// В звонке кнопки только с иконками. Подпись остаётся в разметке (по ней кнопку
// называют скринридеры) и всплывает подсказкой при наведении, см. .meet-tooltip.
const LABEL = 'meet-tooltip';

// Меню выбора устройств на телефонах прячем: экономим место, устройство обычно одно.
const MENU = 'lk-button-group-menu hidden sm:block';

export default function Controls() {
  const t = useTranslations('Controls');
  const { isScreenShareEnabled, isMicrophoneEnabled, isCameraEnabled, microphoneTrack } =
    useLocalParticipant();
  // Мобильные браузеры без getDisplayMedia (iOS Safari) кнопку демонстрации не видят.
  const canShareScreen =
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;

  return (
    <div className="lk-control-bar">
      <div className="lk-button-group">
        <TrackToggle source={Track.Source.Microphone} showIcon={false}>
          {isMicrophoneEnabled ? (
            <MicLevelIcon
              track={microphoneTrack?.track as LocalAudioTrack | undefined}
              className={ICON}
            />
          ) : (
            <MicrophoneSlashIcon className={ICON} />
          )}
          <span className={LABEL}>
            {isMicrophoneEnabled ? t('microphone') : t('microphoneOff')}
          </span>
        </TrackToggle>
        <AudioDeviceMenu className={MENU} />
      </div>

      <div className="lk-button-group">
        <TrackToggle source={Track.Source.Camera} showIcon={false}>
          {isCameraEnabled ? (
            <VideoCameraIcon className={ICON} />
          ) : (
            <VideoCameraSlashIcon className={ICON} />
          )}
          <span className={LABEL}>{isCameraEnabled ? t('camera') : t('cameraOff')}</span>
        </TrackToggle>
        <div className={MENU}>
          {/* Камеру запоминаем для следующего входа, как микрофон в AudioDeviceMenu */}
          <MediaDeviceMenu
            kind="videoinput"
            onActiveDeviceChange={(_kind, deviceId) => saveVideoInput(deviceId)}
          />
        </div>
      </div>

      {canShareScreen ? (
        <TrackToggle
          source={Track.Source.ScreenShare}
          captureOptions={{ audio: true, selfBrowserSurface: 'include' }}
          showIcon={false}
        >
          <ComputerDesktopIcon className={ICON} />
          <span className={LABEL}>{isScreenShareEnabled ? t('stopShare') : t('shareScreen')}</span>
        </TrackToggle>
      ) : null}

      <RecordButton />

      <CaptionsButton />

      <TranscriptButton />

      <ReactionsButton />

      {/* Счётчик непрочитанных рисует сам ChatToggle через data-lk-unread-msgs */}
      <ChatToggle>
        <ChatBubbleLeftRightIcon className={ICON} />
        <span className={LABEL}>{t('chat')}</span>
      </ChatToggle>

      <DisconnectButton>
        <ArrowRightStartOnRectangleIcon className={ICON} />
        <span className={LABEL}>{t('leave')}</span>
      </DisconnectButton>

      <StartAudio label={t('startAudio')} />
    </div>
  );
}
