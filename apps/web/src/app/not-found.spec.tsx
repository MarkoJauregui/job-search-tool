import { render, screen } from '@testing-library/react';
import NotFound from './not-found';

describe('Not-found page', () => {
  it('says nothing is at this address', () => {
    render(<NotFound />);

    screen.getByRole('heading', { level: 1, name: 'Page not found' });
  });

  it('links back to the list', () => {
    render(<NotFound />);

    const link = screen.getByRole('link', { name: 'Back to scored postings' });
    expect(link.getAttribute('href')).toBe('/');
  });
});
