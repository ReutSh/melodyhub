import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DemoMedia } from './MessageComposer';
import { MessageComposer } from './MessageComposer';

const photo = { url: 'https://picsum.photos/seed/x/960/720', width: 960, height: 720, alt: 'A rehearsal room' };
const demoMedia: DemoMedia = {
  photos: [photo],
  voiceMessage: (index, durationSeconds) => ({ url: `clip-${String(index)}.mp3`, durationSeconds }),
};

function setup(props: Partial<Parameters<typeof MessageComposer>[0]> = {}) {
  const onSend = vi.fn();
  const onTyping = vi.fn();
  const user = userEvent.setup();
  render(<MessageComposer recipientName="Kofi Mensah" onSend={onSend} onTyping={onTyping} demoMedia={demoMedia} {...props} />);
  return { onSend, onTyping, user, field: screen.getByRole('textbox', { name: 'Message Kofi Mensah' }) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MessageComposer', () => {
  it('sends on Enter, adds a line on Shift+Enter, and clears the field', async () => {
    const { onSend, onTyping, user, field } = setup();
    await user.type(field, 'Hello{Shift>}{Enter}{/Shift}there');
    expect(field).toHaveValue('Hello\nthere');
    expect(onTyping).toHaveBeenLastCalledWith(true);
    await user.keyboard('{Enter}');
    expect(onSend).toHaveBeenCalledWith({ kind: 'text', text: 'Hello\nthere' });
    expect(field).toHaveValue('');
    expect(onTyping).toHaveBeenLastCalledWith(false);
  });

  it('doesn’t send an empty message', async () => {
    const { onSend, user, field } = setup();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await user.type(field, '   {Enter}');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends a sample photo with a caption', async () => {
    const { onSend, user, field } = setup();
    await user.click(screen.getByRole('button', { name: 'Add photo' }));
    expect(screen.getByRole('button', { name: 'Add photo' })).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Choose sample photo: A rehearsal room' }));
    expect(field).toHaveFocus();
    await user.type(field, 'Our room');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith({ kind: 'image', image: photo, text: 'Our room' });
  });

  it('records a simulated voice message and sends it with its length', async () => {
    let now = Date.parse('2026-12-16T09:00:00.000Z');
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const { onSend, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Record voice message' }));
    expect(screen.getByRole('status')).toHaveTextContent('Recording…');
    now += 3200;
    expect(await screen.findByText('0:03')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stop and send' }));
    expect(onSend).toHaveBeenCalledWith({ kind: 'audio', audio: { url: 'clip-0.mp3', durationSeconds: 3 } });
    expect(screen.getByRole('textbox', { name: 'Message Kofi Mensah' })).toHaveFocus();
  });

  it('cancels a recording without sending', async () => {
    const { onSend, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Record voice message' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Message Kofi Mensah' })).toHaveFocus();
  });

  it('shows the reason in place of the composer when sending isn’t allowed', () => {
    render(<MessageComposer recipientName="Sofia Reyes" onSend={vi.fn()} demoMedia={demoMedia} disabledReason="You can send more once Sofia Reyes accepts" />);
    expect(screen.getByRole('note')).toHaveTextContent('You can send more once Sofia Reyes accepts');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
