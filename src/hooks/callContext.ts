import { createContext, useContext } from 'react';
import type { CallType } from '../types';

export interface CallControls {
  /** Starts a call from a conversation; rejects with the reason (e.g. a block, or already in a call). */
  startCall: (conversationId: string, type: CallType) => Promise<void>;
  /** Whether a call is ringing or connected: the start buttons say so instead of calling. */
  inCall: boolean;
}

export const CallContext = createContext<CallControls | null>(null);

/** The call controls from CallProvider (in AppLayout). */
export function useCalls(): CallControls {
  const controls = useContext(CallContext);
  if (!controls) throw new Error('useCalls must be used inside CallProvider');
  return controls;
}
