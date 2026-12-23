// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Caption } from './Caption';
import type { CaptionPart } from './chapterModel';

const numbers = new Map([['s1', 1], ['s2', 2]]);

describe('Caption', () => {
  it('shows a [n] link after each cited part, numbered by its source', () => {
    const parts: CaptionPart[] = [
      { kind: 'text', text: 'Tilt: ' },
      { kind: 'value', text: '9.6°', sourceId: 's1' },
      { kind: 'text', text: ' · Magnetopause: ' },
      { kind: 'value', text: '6–10 Earth radii', sourceId: 's2' },
    ];
    const { container } = render(<Caption parts={parts} numbers={numbers} />);
    expect(screen.getByRole('link', { name: 'Source 1' })).toHaveTextContent('[1]');
    expect(screen.getByRole('link', { name: 'Source 2' })).toHaveTextContent('[2]');
    expect(container.querySelectorAll('.num')).toHaveLength(2);
  });

  it('wraps a quote in curly marks', () => {
    render(<Caption parts={[{ kind: 'quote', text: 'A deep canyon', sourceId: 's1' }]} numbers={numbers} />);
    expect(screen.getByText(/“A deep canyon”/)).toBeInTheDocument();
  });

  it('shows one link for two values from the same source in a row', () => {
    const parts: CaptionPart[] = [
      { kind: 'value', text: 'a', sourceId: 's1' },
      { kind: 'text', text: ' and ' },
      { kind: 'value', text: 'a', sourceId: 's1' },
    ];
    render(<Caption parts={parts} numbers={numbers} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
