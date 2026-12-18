import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { CallWithPeer } from '../../types';
import { CallPanel } from './CallPanel';
import type { CallPanelProps } from './CallPanel';

// jsdom has no showModal: open the dialog the simple way.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

const peer = { id: 'u2', name: 'Kofi Mensah', handle: '@kofi', instruments: [], genres: [], allowSharing: true, whoCanMessage: 'everyone', whoCanCall: 'connections', createdAt: '2024-01-01T00:00:00.000Z' } as const;
const base: CallWithPeer = { id: 'c1', conversationId: 'cv', callerId: 'u1', calleeId: 'u2', type: 'video', status: 'ringing', createdAt: '2026-12-16T09:00:00.000Z', peer: { ...peer, instruments: [], genres: [] } };

function setup(props: Partial<CallPanelProps> = {}) {
  const handlers = { onAccept: vi.fn(), onDecline: vi.fn(), onEnd: vi.fn(), onToggleMute: vi.fn(), onToggleCamera: vi.fn() };
  const view = render(<CallPanel call={base} direction="outgoing" muted={false} cameraOn remoteVideoUrl="clip.mp4" {...handlers} {...props} />);
  return { ...handlers, ...view };
}

describe('CallPanel', () => {
  it('is a labelled dialog: "Calling Kofi…" with Cancel focused', () => {
    const { onEnd } = setup();
    expect(screen.getByRole('dialog', { name: 'Calling Kofi…' })).toBeInTheDocument();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel).toHaveFocus();
    cancel.click();
    expect(onEnd).toHaveBeenCalled();
  });

  it('offers Accept (focused) and Decline for an incoming call', async () => {
    const { onAccept, onDecline } = setup({ direction: 'incoming', call: { ...base, callerId: 'u2', calleeId: 'u1' } });
    expect(screen.getByRole('dialog', { name: 'Incoming video call' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(onDecline).toHaveBeenCalledTimes(1);
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('when connected: a timer, and Mute, Camera and End whose labels follow the state, announced', async () => {
    const ongoing = { ...base, status: 'ongoing' as const, startedAt: new Date(Date.now() - 65_000).toISOString() };
    const { onToggleMute, onToggleCamera, rerender } = setup({ call: ongoing });
    expect(screen.getByRole('timer')).toHaveTextContent('1:05');
    expect(screen.getByText('Camera preview (demo)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mute' }));
    expect(onToggleMute).toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Microphone muted');
    await userEvent.click(screen.getByRole('button', { name: 'Turn camera off' }));
    expect(onToggleCamera).toHaveBeenCalled();
    rerender(
      <CallPanel call={ongoing} direction="outgoing" muted cameraOn={false} remoteVideoUrl="clip.mp4" onAccept={vi.fn()} onDecline={vi.fn()} onEnd={vi.fn()} onToggleMute={vi.fn()} onToggleCamera={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Unmute' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Turn camera on' })).toBeInTheDocument();
    expect(screen.getByText('Camera off')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End' })).toBeInTheDocument();
  });

  it('has no camera control in a voice call', () => {
    setup({ call: { ...base, type: 'voice', status: 'ongoing', startedAt: new Date().toISOString() } });
    expect(screen.queryByRole('button', { name: /camera/i })).not.toBeInTheDocument();
  });
});
