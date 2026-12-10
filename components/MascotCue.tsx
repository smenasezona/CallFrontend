'use client';

import { useEffect } from 'react';
import { emitMascot, type MascotEvent } from '../lib/mascot-events';

/** Сообщает маскоту о событии, когда экран показан: для серверных экранов вроде 404. */
export default function MascotCue({ event }: { event: MascotEvent }) {
  useEffect(() => {
    emitMascot(event);
  }, [event]);
  return null;
}
