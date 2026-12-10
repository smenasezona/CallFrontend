import { ParticipantKind, type Participant } from 'livekit-client';
import { isCaptionsAgent } from './captions-agent';

/**
 * Агент (субтитры) среди участников комнаты: у него kind AGENT от LiveKit и атрибут
 * mymeet.role от воркера. Людям его не показываем: ни плитки, ни счётчика, ни звука входа.
 */
export function isAgentParticipant(participant: Participant): boolean {
  return participant.kind === ParticipantKind.AGENT || isCaptionsAgent(participant.attributes);
}

export function isPerson(participant: Participant): boolean {
  return !isAgentParticipant(participant);
}
