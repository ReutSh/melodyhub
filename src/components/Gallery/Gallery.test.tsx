import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getUserMedia } from '../../services';
import { renderWithRouter } from '../../test/render';
import { Gallery } from './Gallery';

describe('Gallery', () => {
  it('renders a labelled tile per item, each linking to its post', async () => {
    const media = await getUserMedia('u7');
    const { user } = renderWithRouter(<Gallery items={media} />);
    const tiles = screen.getAllByRole('link');
    expect(tiles).toHaveLength(media.length);
    const [first] = tiles;
    if (!first) throw new Error('no tiles');
    expect(first).toHaveAccessibleName(/^(Video|Audio|Photo): /);
    await user.click(first);
    expect(screen.getByTestId('path')).toHaveTextContent(`/posts/${media[0]?.postId ?? ''}`);
  });
});
