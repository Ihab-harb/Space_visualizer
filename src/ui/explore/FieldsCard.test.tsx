// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { realCatalog, realDetails } from '../../test/realData';
import { useExploreStore } from '../../state/exploreStore';
import { citationModel } from '../citations';
import { FIELDS_NOTE } from './fieldsModel';
import { FieldsCard } from './FieldsCard';

const catalog = realCatalog();

function show(bodyId: string, onClose = vi.fn()) {
  const body = catalog.bodyById.get(bodyId)!;
  const details = realDetails(bodyId);
  render(<FieldsCard catalog={catalog} body={body} details={details} onClose={onClose} />);
  return { details, numbers: citationModel(catalog, body, details).numbers, onClose, card: screen.getByRole('region', { name: 'Magnetic field' }) };
}
const row = (card: HTMLElement, label: string) => within(card).getByText(label, { selector: 'dt' }).parentElement!;

describe('FieldsCard', () => {
  it('Earth: each row with its [n], the aurora sentence cited, the fixed line, the sources', () => {
    const { card, numbers } = show('earth');
    const link = (el: HTMLElement, id: string) => within(el).getByRole('link', { name: `Source ${numbers.get(id)}` });
    expect(row(card, 'Dipole strength')).toHaveTextContent('0.306 G·R³');
    link(row(card, 'Dipole strength'), 'nssdca-earth-fact-sheet');
    link(row(card, 'Tilt'), 'nssdca-earth-fact-sheet');
    link(row(card, 'Offset'), 'nssdca-earth-fact-sheet');
    link(row(card, 'Surface field'), 'nssdca-earth-fact-sheet');
    link(row(card, 'Magnetopause'), 'nasa-image-earths-magnetosphere');
    link(row(card, 'Aurora latitude'), 'esa-cluster-high-latitude-auroras');
    const aurora = card.querySelector('.explore-card__quote') as HTMLElement;
    expect(aurora).toHaveTextContent('cause aurorae, or the northern and southern lights');
    link(aurora, 'nasa-science-earth');
    expect(card).toHaveTextContent(FIELDS_NOTE);
    expect(within(card).getByRole('list', { name: 'Sources' })).toBeInTheDocument();
  });

  it('Saturn: "not stated" for the magnetopause carries no citation; the latitude is illustrative', () => {
    const { card } = show('saturn');
    expect(row(card, 'Magnetopause')).toHaveTextContent('not stated');
    expect(within(row(card, 'Magnetopause')).queryByRole('link')).toBeNull();
    expect(row(card, 'Aurora latitude')).toHaveTextContent('position illustrative');
    expect(within(row(card, 'Aurora latitude')).queryByRole('link')).toBeNull();
  });

  it('Venus: the cited "no global field" sentence and no rows', () => {
    const { card, numbers } = show('venus');
    expect(card).toHaveTextContent('No global magnetic field');
    expect(within(card).getByRole('link', { name: `Source ${numbers.get('nssdca-planetary-fact-sheet')}` })).toBeInTheDocument();
    expect(card.querySelector('dl')).toBeNull();
  });

  it('Mars: the crustal-magnetism note below, cited', () => {
    const { card, numbers } = show('mars');
    expect(card).toHaveTextContent('pockets of strong magnetism locked up in its crust');
    expect(within(card).getByRole('link', { name: `Source ${numbers.get('esa-mars-express-crustal-fields')}` })).toBeInTheDocument();
  });

  it.each(['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'])('%s: every [n] on the card has its entry in the Sources list, in number order', (id) => {
    const { card } = show(id);
    const links = within(card).queryAllByRole('link', { name: /^Source \d+$/ });
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) {
      const target = a.getAttribute('href')!.slice(1);
      const item = card.querySelector(`li#${CSS.escape(target)}`);
      expect(item, `${a.textContent} -> #${target}`).not.toBeNull();
      expect(target.startsWith('fields-source-')).toBe(true);
    }
    const items = [...card.querySelectorAll('ol[aria-label="Sources"] > li')];
    const shown = items.map((li) => Number(/\[(\d+)\]/.exec(li.textContent ?? '')![1]));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(new Set(links.map((a) => a.getAttribute('href'))).size).toBe(items.length);
  });

  it('on a phone, reports the sheet height as a share of the screen while it shows, and 0 once it closes', () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(422);
    const height = window.innerHeight;
    try {
      const body = catalog.bodyById.get('earth')!;
      const props = { catalog, body, details: realDetails('earth'), onClose: vi.fn() };
      const desk = render(<FieldsCard {...props} />);
      expect(useExploreStore.getState().insetBottom).toBe(0);
      desk.unmount();
      const phone = render(<FieldsCard {...props} narrow />);
      expect(useExploreStore.getState().insetBottom).toBeCloseTo(422 / height);
      phone.unmount();
      expect(useExploreStore.getState().insetBottom).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('closes with the button', async () => {
    const { card, onClose } = show('earth');
    await userEvent.click(within(card).getByRole('button', { name: 'Close field card' }));
    expect(onClose).toHaveBeenCalled();
  });
});
