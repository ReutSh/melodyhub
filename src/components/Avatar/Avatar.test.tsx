import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '../../test/render';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it('shows the photo with the label as alt text', () => {
    renderWithRouter(<Avatar name="Lena Park" src="/lena.jpg" size="md" />);
    expect(screen.getByRole('img', { name: 'Lena Park' })).toHaveAttribute('src', '/lena.jpg');
  });

  it('shows initials when there is no photo, labelled with the name', () => {
    renderWithRouter(<Avatar name="Maximiliana Konstantinopoulou-Vanderbilt" size="lg" label="Her profile photo" />);
    const avatar = screen.getByRole('img', { name: 'Her profile photo' });
    expect(avatar.tagName).toBe('SPAN');
    expect(avatar).toHaveTextContent('MK');
  });

  it('switches to initials when the photo fails to load, and retries a new URL', () => {
    const { rerender } = renderWithRouter(<Avatar name="Lena Park" src="/broken.jpg" size="md" />);
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByRole('img', { name: 'Lena Park' })).toHaveTextContent('LP');
    rerender(<Avatar name="Lena Park" src="/fixed.jpg" size="md" />);
    expect(screen.getByRole('img', { name: 'Lena Park' })).toHaveAttribute('src', '/fixed.jpg');
  });

  it('shows a person icon for an empty name', () => {
    renderWithRouter(<Avatar name="" size="sm" label="Unknown musician" />);
    const avatar = screen.getByRole('img', { name: 'Unknown musician' });
    expect(avatar.textContent).toBe('');
    expect(avatar.querySelector('svg')).not.toBeNull();
  });

  it('when decorative, is hidden from assistive tech and the Tab order, with or without a photo', () => {
    for (const src of ['/lena.jpg', undefined]) {
      const { unmount, container } = renderWithRouter(<Avatar name="Lena Park" src={src} size="md" to="/users/u1" decorative />);
      expect(screen.queryByRole('img')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
      const link = container.querySelector('a');
      expect(link).toHaveAttribute('tabindex', '-1');
      expect(link).toHaveAttribute('aria-hidden', 'true');
      unmount();
    }
  });

  it('as a non-decorative link, is named by its label', () => {
    renderWithRouter(<Avatar name="Kofi Mensah" size="md" to="/users/u2" />);
    expect(screen.getByRole('link', { name: 'Kofi Mensah' })).toHaveAttribute('href', '/users/u2');
  });
});
