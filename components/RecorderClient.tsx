'use client';

import dynamic from 'next/dynamic';

// Компоненты LiveKit трогают navigator при монтировании: только клиент, как MeetingClient.
const Recorder = dynamic(() => import('./Recorder'), { ssr: false });

export default function RecorderClient({ serverUrl, token }: { serverUrl: string; token: string }) {
  return <Recorder serverUrl={serverUrl} token={token} />;
}
