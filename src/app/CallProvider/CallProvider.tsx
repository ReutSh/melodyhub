import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CallPanel } from '../../components/CallPanel';
import { CallContext } from '../../hooks/callContext';
import type { CallControls } from '../../hooks/callContext';
import {
  answerCall,
  declineCall,
  endCall,
  getDemoCallVideoUrl,
  setCameraEnabled,
  setMicrophoneEnabled,
  startCall as startCallService,
  subscribeToCall,
  subscribeToIncomingCalls,
} from '../../services/calls';
import type { CallType, CallWithPeer } from '../../types';

interface ActiveCall {
  call: CallWithPeer;
  direction: 'outgoing' | 'incoming';
}

const FINAL = new Set(['ended', 'missed', 'declined', 'cancelled', 'failed']);

/**
 * Holds the current call and shows CallPanel above every screen (specs/product.md §12.2), so a call
 * survives navigation. Rendered once by AppLayout; re-mounted when the demo user changes, and a
 * call still open then is hung up.
 */
export function CallProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveCall>();
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  // Where focus was before the panel opened, to put it back after the call.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const activeId = active?.call.id;

  const open = useCallback((call: CallWithPeer, direction: ActiveCall['direction']) => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMuted(false);
    setCameraOn(true);
    setActive({ call, direction });
  }, []);

  useEffect(() => subscribeToIncomingCalls((call) => { open(call, 'incoming'); }), [open]);

  // Follow the call: connected, ended (by a timer, or by me).
  useEffect(() => {
    if (!activeId) return;
    return subscribeToCall(activeId, (update) => {
      if (FINAL.has(update.status)) {
        setActive(undefined);
        const target = returnFocusRef.current;
        // Back to where the user was if that still takes focus (a control in a closed dialog
        // doesn't), otherwise to the main content.
        requestAnimationFrame(() => {
          if (target?.isConnected) target.focus();
          if (document.activeElement !== target) document.getElementById('main')?.focus();
        });
        return;
      }
      setActive((current) => (current?.call.id === update.id ? { ...current, call: { ...current.call, ...update } } : current));
    });
  }, [activeId]);

  // Leaving (user switch, reset): hang up, so the call isn't left ringing in the data.
  const activeRef = useRef(activeId);
  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);
  useEffect(
    () => () => {
      if (activeRef.current) void endCall(activeRef.current).catch(() => undefined);
    },
    [],
  );

  const startCall = useCallback(
    async (conversationId: string, type: CallType) => {
      const call = await startCallService(conversationId, type);
      open(call, 'outgoing');
    },
    [open],
  );

  const controls = useMemo((): CallControls => ({ startCall, inCall: Boolean(activeId) }), [startCall, activeId]);

  return (
    <CallContext value={controls}>
      {children}
      {active && (
        <CallPanel
          key={active.call.id}
          call={active.call}
          direction={active.direction}
          remoteVideoUrl={getDemoCallVideoUrl()}
          muted={muted}
          cameraOn={cameraOn}
          onAccept={() => void answerCall(active.call.id)}
          onDecline={() => void declineCall(active.call.id)}
          onEnd={() => void endCall(active.call.id)}
          onToggleMute={() => {
            setMuted(!muted);
            void setMicrophoneEnabled(active.call.id, muted);
          }}
          onToggleCamera={() => {
            setCameraOn(!cameraOn);
            void setCameraEnabled(active.call.id, !cameraOn);
          }}
        />
      )}
    </CallContext>
  );
}
