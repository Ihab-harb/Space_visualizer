// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useExploreStore } from '../../state/exploreStore';
import { realCatalog, realDetails } from '../../test/realData';
import { citationModel } from '../citations';
import { MissionTimeline } from './MissionTimeline';

const catalog = realCatalog();

function show(bodyId: string, props: { autoFocus?: boolean; onClose?: () => void } = {}) {
  const body = catalog.bodyById.get(bodyId)!;
  const details = realDetails(bodyId);
  const onClose = props.onClose ?? vi.fn();
  render(<MissionTimeline catalog={catalog} body={body} details={details} autoFocus={props.autoFocus ?? false} onClose={onClose} />);
  return { details, numbers: citationModel(catalog, body, details).numbers, onClose, panel: screen.getByRole('dialog', { name: 'Missions' }) };
}

describe('MissionTimeline', () => {
  afterEach(() => useExploreStore.setState({ highlightedMissionId: null }));

  it('Venus: six rows, Mariner 2 first, each with its dates and a matching [n]', () => {
    const { panel, details, numbers } = show('venus');
    const rows = Array.from(panel.querySelectorAll<HTMLElement>('li[data-mission]'));
    expect(rows).toHaveLength(6);
    expect(within(rows[0]!).getByText('Mariner 2')).toBeInTheDocument();
    expect(rows[0]).toHaveTextContent('Launched 1962-08-27');
    expect(rows[0]).toHaveTextContent('arrived 1962-12-14');
    rows.forEach((row, i) => {
      const mission = details.missions[i]!;
      expect(row).toHaveAttribute('data-mission', mission.id);
      expect(within(row).getByRole('link', { name: `Source ${numbers.get(mission.sourceId)}` })).toHaveAttribute('href', `#missions-source-${mission.sourceId}`);
    });
    expect(within(panel).getByRole('list', { name: 'Sources' })).toBeInTheDocument();
  });

  it('shows the decade years on the axis', () => {
    const { panel } = show('venus');
    for (const y of ['1960', '1980', '2000', '2020']) expect(within(panel).getAllByText(y).length).toBeGreaterThan(0);
  });

  it('marks the highlighted mission', () => {
    useExploreStore.setState({ highlightedMissionId: 'magellan' });
    const { panel } = show('venus');
    const current = panel.querySelectorAll('[aria-current="true"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAttribute('data-mission', 'magellan');
  });

  it('does not take focus without autoFocus', () => {
    const { panel } = show('venus', { autoFocus: false });
    expect(document.activeElement).not.toBe(within(panel).getByRole('button', { name: 'Close missions' }));
  });

  it('autoFocus puts focus on the close button, and it calls onClose', async () => {
    const { panel, onClose } = show('venus', { autoFocus: true });
    const close = within(panel).getByRole('button', { name: 'Close missions' });
    expect(document.activeElement).toBe(close);
    await userEvent.click(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
