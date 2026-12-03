import { render, screen } from '@testing-library/react';

import { Toc } from './toc';

it('links to each heading and indents h3', () => {
  render(
    <Toc
      items={[
        { id: '설치', text: '설치', depth: 2 },
        { id: '세부', text: '세부', depth: 3 },
      ]}
    />,
  );
  const nav = screen.getByRole('navigation', { name: '목차' });
  expect(nav).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '설치' })).toHaveAttribute('href', '#설치');
  expect(screen.getByRole('link', { name: '세부' }).className).toContain('pl-6');
});
