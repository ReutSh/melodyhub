import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '../../test/render';
import { NavBar } from './NavBar';

// jsdom drops the space before the visually hidden " an Opportunity" that Chrome keeps, hence \s*.
const CREATE = /^Create\s*an Opportunity$/;

describe('NavBar', () => {
  it('both Create links are named "Create an Opportunity" and open the form', () => {
    renderWithRouter(<NavBar currentUserId="u1" />, { path: '/feed' });
    const links = screen.getAllByRole('link', { name: CREATE });
    // One is shown per layout (CSS); jsdom applies no CSS, so both are present here.
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute('href', '/opportunities/new');
  });

  it('passes the screen’s Back context to the form', async () => {
    const createState = { from: { pathname: '/users/u5', search: '', label: 'Aiko Tanaka’s profile' } };
    const { user, router } = renderWithRouter(<NavBar currentUserId="u1" createState={createState} />, { path: '/users/u5' });
    const [tab] = screen.getAllByRole('link', { name: CREATE });
    if (!tab) throw new Error('no Create link');
    await user.click(tab);
    expect(router.state.location.pathname).toBe('/opportunities/new');
    expect(router.state.location.state).toEqual(createState);
  });

  it('has a Calendar tab; on the calendar it, not Opportunities, is the current page', () => {
    renderWithRouter(<NavBar currentUserId="u1" />, { path: '/opportunities/calendar' });
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');
    // jsdom applies no CSS, so it sees the phone's name, "Explore Opportunities".
    expect(screen.getByRole('link', { name: /Opportunities$/ })).not.toHaveAttribute('aria-current');
  });

  it('keeps Opportunities current on the hub and an opportunity', () => {
    renderWithRouter(<NavBar currentUserId="u1" />, { path: '/opportunities/o11' });
    expect(screen.getByRole('link', { name: /Opportunities$/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Calendar' })).not.toHaveAttribute('aria-current');
  });

  it('a trailing slash on the calendar still marks only Calendar', () => {
    renderWithRouter(<NavBar currentUserId="u1" />, { path: '/opportunities/calendar/' });
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /Opportunities$/ })).not.toHaveAttribute('aria-current');
  });
});
