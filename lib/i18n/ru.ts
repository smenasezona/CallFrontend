/**
 * Словарь интерфейса, русский. Язык пока единственный, выбора языка нет (README, «Локализация»).
 * Доступ через lib/i18n/index.ts: useTranslations('Controls') в клиентских компонентах,
 * getTranslations в серверном коде, дальше t('chat'). Подстановка {name} в строке заполняется
 * вторым аргументом: t('participants', { count: 3 }). Группы по экранам и компонентам, общие
 * строки в Common. Второй язык это такой же объект с теми же ключами (тип Dictionary их сверит).
 */
export const ru = {
  /** <title>, описание и превью ссылки: app/layout.tsx, app/[roomId]/page.tsx, lib/metadata.ts */
  Meta: {
    /** {page}: название страницы из ключей ниже */
    pageTitle: 'mymeet.ai · {page}',
    meeting: 'Встреча',
    recording: 'Запись встречи',
    invite: 'Приглашение на встречу',
    description: 'Видеовстречи по ссылке: без установки и без аккаунта',
    inviteDescription: 'Откройте ссылку, введите имя и войдите. Без установки и без аккаунта',
    ogTitle: 'Видеовстречи mymeet.ai',
    ogImageAlt: 'mymeet.ai: приглашение на видеовстречу по ссылке',
  },
  /** Экран «Создать встречу»: app/page.tsx */
  Home: {
    eyebrow: 'Видеовстречи mymeet.ai',
    title: 'Встреча по ссылке за пару секунд',
    lead: 'Создайте комнату и отправьте ссылку. Участники войдут из браузера по имени, без установки и без аккаунта.',
    create: 'Создать встречу',
    creating: 'Создаём…',
    linkLabel: 'Ссылка для участников',
    enter: 'Войти в комнату',
    createAnother: 'Создать ещё одну',
    note: 'Ссылка работает, пока вы её не потеряли: комната открывается при первом входе и закрывается, когда все вышли.',
    noAccountTitle: 'Без установки и аккаунта',
    noAccountText: 'Открыть ссылку в браузере и войти по имени.',
    participantsTitle: 'До 100 участников',
    participantsText: 'Видео, звук и демонстрация экрана.',
    chatTitle: 'Чат и реакции',
    chatText: 'Писать и реагировать, не перебивая говорящего.',
    recordingTitle: 'Запись и субтитры',
    recordingText: 'Запись звонка и живые субтитры по кнопке.',
  },
  /** app/not-found.tsx */
  NotFound: {
    title: 'Такой встречи нет',
    text: 'Проверьте ссылку: она выглядит как call.mymeet.ai/xxx-xxxx-xxx, только строчные латинские буквы.',
  },
  /** Ошибка рендера: app/error.tsx */
  Error: {
    title: 'Что-то пошло не так',
    text: 'Страница не смогла отрисоваться. Попробуйте ещё раз или откройте ссылку заново.',
    retry: 'Попробовать снова',
  },
  /**
   * Экраны после звонка, components/EndedScreen.tsx: left вышел сам, closed комната закрылась,
   * error соединение оборвалось. Ключи `${variant}Title`, `${variant}Text`, `${variant}Again`.
   */
  Ended: {
    leftTitle: 'Вы вышли из встречи',
    leftText: 'Вернуться можно по той же ссылке, пока в комнате кто-то есть.',
    leftAgain: 'Вернуться во встречу',
    closedTitle: 'Встреча закрыта',
    closedText: 'Все участники вышли, и комната закрылась. По той же ссылке можно начать заново.',
    closedAgain: 'Войти снова',
    errorTitle: 'Соединение прервалось',
    errorText: 'Проверьте интернет и доступ к камере и микрофону, затем попробуйте ещё раз.',
    errorAgain: 'Попробовать снова',
    /** {reason}: DisconnectReason от LiveKit, как есть */
    reason: 'Причина: {reason}',
  },
  /** Экран перед входом: components/PreJoinScreen.tsx, components/MeetingClient.tsx */
  PreJoin: {
    eyebrow: 'Приглашение на встречу',
    title: 'Готовы войти?',
    /** {count}: сколько людей сейчас в комнате, больше нуля */
    online: 'сейчас в комнате: {count}',
    empty: 'пока никого нет, вы будете первым',
    join: 'Присоединиться',
    joining: 'Подключаем…',
    name: 'Ваше имя',
    microphone: 'Микрофон',
    camera: 'Камера',
    note: 'Без записи и без аккаунта. До 100 участников, вход по имени.',
    /** {reason}: текст ошибки от /api или сети */
    joinFailed: 'Не удалось войти: {reason}',
  },
  /** Меню выбора устройств: components/PreJoin.tsx, components/AudioDeviceMenu.tsx */
  Devices: {
    audioSettings: 'Настройки звука',
    pickMicrophone: 'Выбрать микрофон',
    pickCamera: 'Выбрать камеру',
    microphone: 'Микрофон',
    speakers: 'Динамики',
    /** Устройство без названия (браузер не дал разрешения), {n}: номер в списке с единицы */
    unnamed: 'Устройство {n}',
  },
  /** Шапка комнаты: components/TopBar.tsx */
  TopBar: {
    title: 'Встреча',
    /** {count}: людей в комнате, агент субтитров не считается */
    participants: 'участников: {count}',
    copyLink: 'Ссылка',
  },
  /** Панель управления: components/Controls.tsx */
  Controls: {
    microphone: 'Микрофон',
    microphoneOff: 'Микрофон выкл.',
    camera: 'Камера',
    cameraOff: 'Камера выкл.',
    shareScreen: 'Демонстрация',
    stopShare: 'Остановить показ',
    chat: 'Чат',
    leave: 'Выйти',
    /** Кнопка LiveKit, когда браузер не включает звук без клика */
    startAudio: 'Включить звук',
  },
  /** components/CopyLink.tsx */
  CopyLink: {
    copy: 'Скопировать ссылку',
    copied: 'Скопировано',
    /** window.prompt, когда clipboard API недоступен */
    prompt: 'Скопируйте ссылку',
  },
  /** Запись: components/RecordButton.tsx, components/Recording.tsx */
  Recording: {
    start: 'Записать',
    starting: 'Запускаем запись…',
    stop: 'Остановить запись',
    stopping: 'Останавливаем…',
    badge: 'Идёт запись',
    startFailed: 'Запись не запустилась, попробуйте ещё раз',
    stopFailed: 'Запись всё ещё идёт, попробуйте остановить ещё раз',
  },
  /** Субтитры: components/CaptionsButton.tsx, components/Captions.tsx */
  Captions: {
    start: 'Субтитры',
    starting: 'Включаем субтитры…',
    stop: 'Выключить субтитры',
    stopping: 'Выключаем…',
    transcript: 'Транскрипт',
    badge: 'Субтитры',
    badgeBroken: 'Субтитры: нет связи',
    brokenHint: 'Сервер распознавания не отвечает, пробуем снова',
    startFailed: 'Субтитры не включились, попробуйте ещё раз',
    stopFailed: 'Субтитры всё ещё идут, попробуйте выключить ещё раз',
  },
  /** Панель транскрипта: components/TranscriptPanel.tsx */
  Transcript: {
    title: 'Транскрипт',
    ariaLabel: 'Транскрипт встречи',
    showOverlay: 'Показывать субтитры поверх видео',
    hideOverlay: 'Скрыть субтитры поверх видео',
    copy: 'Скопировать транскрипт',
    copied: 'Скопировано',
    close: 'Закрыть транскрипт',
    offTitle: 'Субтитры выключены',
    offText:
      'Включите их кнопкой «Субтитры»: речь участников будет распознаваться и появляться здесь. Видят все, в запись не попадает.',
    silenceTitle: 'Пока тишина',
    silenceText: 'Реплики появятся, как только кто-нибудь заговорит.',
    brokenTitle: 'Нет связи с распознаванием',
    brokenText:
      'Сервер распознавания не отвечает, пробуем подключиться снова. Реплики пойдут, как только связь вернётся.',
    newBelow: 'Новые реплики',
  },
  /** Чат: components/ChatPanel.tsx */
  Chat: {
    title: 'Чат встречи',
    close: 'Закрыть чат',
    emptyTitle: 'Сообщений пока нет',
    emptyText: 'Чат видят все участники. В запись и транскрипт он не попадает.',
    newBelow: 'Новые сообщения',
    placeholder: 'Сообщение…',
    send: 'Отправить',
  },
  /** components/Reactions.tsx */
  Reactions: {
    button: 'Реакция',
    send: 'Отправить реакцию',
  },
  /** Раскладка комнаты: components/TileContent.tsx, components/CarouselResizer.tsx */
  Layout: {
    /** Подпись плитки с демонстрацией экрана, дальше имя участника */
    screenShare: 'Экран:',
    carouselWidth: 'Ширина списка участников',
  },
  /** Общие: автор своих сообщений и реплик, участник без имени, кнопка экранов-карточек */
  Common: {
    you: 'Вы',
    participant: 'Участник',
    createOwn: 'Создать свою встречу',
  },
  /**
   * Страница записи для egress, components/Recorder.tsx и app/recorder/page.tsx: текст div.error
   * читает egress, а не человек, и пишет его в причину завершения записи.
   */
  Recorder: {
    /** {reason}: один из ключей ниже или ошибка LiveKit как есть */
    error: 'Страница записи: {reason}',
    noToken: 'в адресе нет token',
    noServer: 'не задан адрес LiveKit (LIVEKIT_WS_URL)',
  },
  /** Маскот: components/Mascot.tsx */
  Mascot: {
    label:
      'Маскот mymeet.ai: нажмите, чтобы поиграть, перетащите или погладьте курсором; меню — правой кнопкой или долгим нажатием',
    hide: 'Спрятать маскота',
    show: 'Позвать маскота',
    menu: 'Чем заняться маскоту',
    ball: 'Мяч: нажмите, чтобы пнуть',
    menuBall: 'Поиграть в мяч',
    menuDance: 'Потанцевать',
    menuCoffee: 'Кофе-брейк',
    menuRead: 'Почитать',
    menuNotes: 'Конспектировать',
    menuSleep: 'Вздремнуть',
    hello: 'Привет!',
    poke1: 'Щекотно!',
    poke2: 'Ещё разок?',
    poke3: 'Хорошая будет встреча',
    poke4: 'Я тут посторожу',
    angry: 'Всё, я обиделся',
    wake: 'Я не спал!',
    bye: 'Пока! Позовите, если что',
    back: 'Я вернулся!',
    landed: 'Уф!',
    whee: 'Уиии!',
    dizzy: 'Голова кружится…',
    pet: 'Мрр…',
    actRead: 'Почитаю немного',
    actNotes: 'Запишу пару мыслей',
    actCoffee: 'Кофе-брейк!',
    actDance: 'Танцуем!',
    actLook: 'Хм…',
    actBall: 'Поиграем в мяч?',
    actSleep: 'Пора вздремнуть',
    join: 'Кто-то пришёл!',
    leave: 'Пока-пока!',
    recOn: 'Конспектирую!',
    recOff: 'Записал всё',
    copied: 'Отправьте коллегам!',
    created: 'Встреча готова!',
    ended: 'Хорошая была встреча!',
    lost: 'Кажется, я заблудился',
    error: 'Ой, что-то сломалось',
  },
  /** message в ответах /api: участник видит его как есть (lib/http.ts, apiFetch) */
  Api: {
    badRoom: 'Некорректная ссылка на встречу',
    nameRequired: 'Введите имя',
    /** {max}: ROOM_MAX_PARTICIPANTS */
    roomFull: 'В комнате уже {max} участников, это максимум',
    livekitUnavailable: 'Сервер видеосвязи недоступен, попробуйте позже',
    /** 429 и 503 от ingress, ответ без тела */
    tooManyRequests: 'Слишком много запросов или сервис перезапускается, попробуйте через минуту',
    emptyRoom: 'В комнате пока никого нет',
    recordingDisabled: 'Запись в этой установке не настроена',
    recordingUnauthorized: 'Управлять записью можно только из комнаты',
    notRecording: 'Сейчас ничего не записывается',
    alreadyRecording: 'Запись уже идёт',
    recordingUnavailable: 'Сервис записи недоступен, попробуйте позже',
    captionsDisabled: 'Субтитры в этой установке не настроены',
    captionsUnauthorized: 'Управлять субтитрами можно только из комнаты',
    captionsNotRunning: 'Субтитры сейчас выключены',
    captionsAlreadyRunning: 'Субтитры уже включены',
    captionsUnavailable: 'Сервис субтитров недоступен, попробуйте позже',
  },
} satisfies Record<string, Record<string, string>>;
