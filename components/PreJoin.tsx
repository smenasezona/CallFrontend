'use client';

import {
  ParticipantPlaceholder,
  TrackToggle,
  useMediaDevices,
  usePersistentUserChoices,
  usePreviewTracks,
  type LocalUserChoices,
} from '@livekit/components-react';
import {
  facingModeFromLocalTrack,
  Track,
  type LocalAudioTrack,
  type LocalVideoTrack,
} from 'livekit-client';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  canSelectAudioOutput,
  loadAudioOutput,
  saveAudioOutput,
  type MeetChoices,
} from '../lib/devices';
import { useTranslations } from '../lib/i18n';
import { useDismiss } from '../lib/use-dismiss';
import MicLevelIcon from './MicLevelIcon';
import MicrophoneSlashIcon from './MicrophoneSlashIcon';

// Размер как у иконок LiveKit в соседней кнопке камеры (16px).
const ICON = 'h-4 w-4 shrink-0';

// Раздел меню устройств: один тип устройств и текущий выбор.
type DeviceSection = {
  kind: 'audioinput' | 'audiooutput' | 'videoinput';
  heading?: string;
  deviceId: string;
  onChange: (deviceId: string) => void;
};

function DeviceList({ section, onPicked }: { section: DeviceSection; onPicked: () => void }) {
  const { kind, deviceId, onChange } = section;
  const devices = useMediaDevices({ kind });
  const t = useTranslations('Devices');

  // Пустой id и 'default' значат «системное по умолчанию»: если такой записи в списке
  // нет (Firefox, Safari), активным считаем первое устройство, как делает LiveKit.
  const current = deviceId || 'default';
  const hasDefault = devices.some((d) => d.deviceId === 'default');
  const isActive = (id: string, index: number) =>
    id === current || (current === 'default' && !hasDefault && index === 0);

  return (
    <ul className="lk-list lk-media-device-select" role="listbox">
      {devices.map((device, index) => (
        <li
          key={device.deviceId || index}
          data-lk-active={isActive(device.deviceId, index)}
          aria-selected={isActive(device.deviceId, index)}
          role="option"
        >
          <button
            type="button"
            className="lk-button"
            onClick={() => {
              onChange(device.deviceId);
              onPicked();
            }}
          >
            {/* Без разрешения на камеру/микрофон браузер не отдаёт названия устройств */}
            {device.label || t('unnamed', { n: index + 1 })}
          </button>
        </li>
      ))}
    </ul>
  );
}

// Меню устройств у кнопки микрофона или камеры. Работает и при выключенном устройстве:
// выбор запоминаем в состоянии, превью-трек пересоздаётся с ним при включении,
// а в комнату он уходит через MeetChoices. Первый раздел — основной: без его
// устройств кнопка неактивна.
function DevicePicker({ label, sections }: { label: string; sections: DeviceSection[] }) {
  const devices = useMediaDevices({ kind: sections[0].kind });
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);

  return (
    <div ref={rootRef} className="lk-button-group-menu">
      <button
        type="button"
        className="lk-button lk-button-menu"
        aria-pressed={open}
        aria-label={label}
        disabled={devices.length === 0}
        onClick={() => setOpen((v) => !v)}
      />
      <div
        className="lk-device-menu"
        style={{ visibility: open ? 'visible' : 'hidden', top: '100%', left: 'auto', right: 0 }}
      >
        {sections.map((section) => (
          <Fragment key={section.kind}>
            {section.heading ? (
              <div className="lk-device-menu-heading">{section.heading}</div>
            ) : null}
            <DeviceList section={section} onPicked={close} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

// Экран перед входом. Копия PreJoin из @livekit/components-react с той же разметкой
// и классами lk-*: у оригинала меню устройств заблокировано, пока камера или микрофон
// выключены, а выбрать устройство нужно и в выключенном состоянии. Раскладка своя: превью и
// устройства слева, справа header (заголовок экрана), имя, кнопка входа и footer.
export default function PreJoin({
  header,
  footer,
  defaults,
  onSubmit,
  onError,
  joinLabel,
  micLabel,
  camLabel,
  userLabel,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  defaults: Partial<LocalUserChoices>;
  onSubmit: (choices: MeetChoices) => void;
  onError?: (e: Error) => void;
  joinLabel: string;
  micLabel: string;
  camLabel: string;
  userLabel: string;
}) {
  const {
    userChoices: initial,
    saveAudioInputEnabled,
    saveVideoInputEnabled,
    saveAudioInputDeviceId,
    saveVideoInputDeviceId,
    saveUsername,
  } = usePersistentUserChoices({ defaults });

  const [audioEnabled, setAudioEnabled] = useState(initial.audioEnabled);
  const [videoEnabled, setVideoEnabled] = useState(initial.videoEnabled);
  const [audioDeviceId, setAudioDeviceId] = useState(initial.audioDeviceId);
  const [videoDeviceId, setVideoDeviceId] = useState(initial.videoDeviceId);
  const [username, setUsername] = useState(initial.username);
  const [audioOutputDeviceId, setAudioOutputDeviceId] = useState(loadAudioOutput);
  const [withOutput] = useState(canSelectAudioOutput);
  const t = useTranslations('Devices');

  // Выбор сохраняется в localStorage тем же ключом, что у LiveKit, и переживает перезагрузку;
  // смена устройства в звонке пишется туда же (lib/devices.ts), так что здесь она видна.
  useEffect(() => {
    saveAudioInputEnabled(audioEnabled);
  }, [audioEnabled, saveAudioInputEnabled]);
  useEffect(() => {
    saveVideoInputEnabled(videoEnabled);
  }, [videoEnabled, saveVideoInputEnabled]);
  useEffect(() => {
    saveAudioInputDeviceId(audioDeviceId);
  }, [audioDeviceId, saveAudioInputDeviceId]);
  useEffect(() => {
    saveVideoInputDeviceId(videoDeviceId);
  }, [videoDeviceId, saveVideoInputDeviceId]);
  useEffect(() => {
    saveUsername(username);
  }, [username, saveUsername]);
  useEffect(() => {
    saveAudioOutput(audioOutputDeviceId);
  }, [audioOutputDeviceId]);

  // В отличие от оригинала берём текущий выбор, а не сохранённый при загрузке:
  // смена устройства пересоздаёт превью, а включение подхватывает выбранное выключенным.
  const tracks = usePreviewTracks(
    {
      audio: audioEnabled ? { deviceId: audioDeviceId } : false,
      video: videoEnabled ? { deviceId: videoDeviceId } : false,
    },
    onError,
  );
  // Когда выключены и камера, и микрофон, usePreviewTracks не сбрасывает прошлые
  // (уже остановленные) треки, и превью осталось бы чёрным. Поэтому смотрим на videoEnabled.
  const videoTrack = useMemo(
    () =>
      videoEnabled
        ? (tracks?.find((t) => t.kind === Track.Kind.Video) as LocalVideoTrack | undefined)
        : undefined,
    [tracks, videoEnabled],
  );
  // Иконка микрофона заливается зелёным по уровню звука, как в звонке: можно проверить
  // микрофон до входа. По той же причине, что и с камерой, смотрим на audioEnabled.
  const audioTrack = audioEnabled
    ? (tracks?.find((t) => t.kind === Track.Kind.Audio) as LocalAudioTrack | undefined)
    : undefined;
  const facingMode = videoTrack ? facingModeFromLocalTrack(videoTrack).facingMode : 'undefined';

  const videoEl = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoEl.current && videoTrack) {
      videoTrack.unmute();
      videoTrack.attach(videoEl.current);
    }
    return () => {
      videoTrack?.detach();
    };
  }, [videoTrack]);

  const choices: MeetChoices = {
    username,
    audioEnabled,
    videoEnabled,
    audioDeviceId,
    videoDeviceId,
    audioOutputDeviceId,
  };
  const isValid = username !== '';

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isValid) onSubmit(choices);
  }

  return (
    <div className="lk-prejoin meet-prejoin">
      <div className="meet-prejoin-media">
        <div className="lk-video-container">
          {videoTrack ? (
            <video ref={videoEl} width="1280" height="720" data-lk-facing-mode={facingMode} />
          ) : null}
          {!videoTrack || !videoEnabled ? (
            <div className="lk-camera-off-note">
              <ParticipantPlaceholder />
            </div>
          ) : null}
        </div>
        <div className="lk-button-group-container">
          <div className="lk-button-group audio">
            <TrackToggle
              initialState={audioEnabled}
              source={Track.Source.Microphone}
              onChange={(enabled) => setAudioEnabled(enabled)}
              showIcon={false}
            >
              {audioEnabled ? (
                <MicLevelIcon track={audioTrack} className={ICON} />
              ) : (
                <MicrophoneSlashIcon className={ICON} />
              )}
              {micLabel}
            </TrackToggle>
            {/* Микрофон и динамики в одном меню, как в звонке (AudioDeviceMenu) */}
            <DevicePicker
              label={withOutput ? t('audioSettings') : t('pickMicrophone')}
              sections={[
                {
                  kind: 'audioinput',
                  heading: withOutput ? t('microphone') : undefined,
                  deviceId: audioDeviceId,
                  onChange: setAudioDeviceId,
                },
                ...(withOutput
                  ? [
                      {
                        kind: 'audiooutput' as const,
                        heading: t('speakers'),
                        deviceId: audioOutputDeviceId,
                        onChange: setAudioOutputDeviceId,
                      },
                    ]
                  : []),
              ]}
            />
          </div>
          <div className="lk-button-group video">
            <TrackToggle
              initialState={videoEnabled}
              source={Track.Source.Camera}
              onChange={(enabled) => setVideoEnabled(enabled)}
            >
              {camLabel}
            </TrackToggle>
            <DevicePicker
              label={t('pickCamera')}
              sections={[
                { kind: 'videoinput', deviceId: videoDeviceId, onChange: setVideoDeviceId },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="meet-prejoin-side">
        {header}
        <form className="lk-username-container" onSubmit={handleSubmit}>
          <input
            className="lk-form-control"
            id="username"
            name="username"
            type="text"
            defaultValue={username}
            placeholder={userLabel}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="off"
          />
          <button className="lk-button lk-join-button" type="submit" disabled={!isValid}>
            {joinLabel}
          </button>
        </form>
        {footer}
      </div>
    </div>
  );
}
