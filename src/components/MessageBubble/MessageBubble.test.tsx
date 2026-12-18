import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MessageBubble } from './MessageBubble';

const text = { id: 'm1', conversationId: 'c1', senderId: 'u1', createdAt: '2026-12-16T09:00:00.000Z', kind: 'text' as const, text: 'Are you free Friday?' };

describe('MessageBubble', () => {
  it.each([
    ['sending', 'Sending…'],
    ['sent', 'Sent'],
    ['read', 'Read'],
  ] as const)('shows the %s state', (status, label) => {
    render(<MessageBubble message={text} mine senderName="Kofi Mensah" status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('shows "Not sent · Retry" when it failed, and retries', async () => {
    const onRetry = vi.fn();
    render(<MessageBubble message={text} mine senderName="Kofi Mensah" status="failed" onRetry={onRetry} />);
    expect(screen.getByText(/Not sent/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('names the sender for screen readers, and shows no status on theirs', () => {
    render(<MessageBubble message={{ ...text, senderId: 'u2' }} mine={false} senderName="Kofi Mensah" />);
    expect(screen.getByRole('listitem')).toHaveTextContent(/^Kofi Mensah: Are you free Friday\?/);
    expect(screen.queryByText('Sent')).not.toBeInTheDocument();
  });

  it('shows a photo with its alt text and caption, and a voice message with its length', () => {
    const { rerender } = render(
      <MessageBubble
        message={{ ...text, kind: 'image', image: { url: 'https://example.com/a.jpg', width: 800, height: 600, alt: 'A set list' }, text: 'Friday!' }}
        mine
        senderName="Kofi Mensah"
      />,
    );
    expect(screen.getByRole('img', { name: 'A set list' })).toBeInTheDocument();
    expect(screen.getByText('Friday!')).toBeInTheDocument();
    rerender(<MessageBubble message={{ ...text, kind: 'audio', audio: { url: 'https://example.com/a.mp3', durationSeconds: 12 } }} mine senderName="Kofi Mensah" />);
    expect(screen.getByText('Voice message · 0:12')).toBeInTheDocument();
  });
});
