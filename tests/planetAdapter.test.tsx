import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StrictMode } from 'react';
import { PlanetInterestPicker } from '../src/components/PlanetInterestPicker';
import type {
  PlanetGalleryElement,
  PlanetItem,
  PlanetLabels,
  PlanetPlanningOptions,
  PlanetPlanningRequest,
  PlanetPlanningResult,
  PlanetSelectionDetail,
} from '../src/integrations/planet-types';

class TestPlanet extends HTMLElement implements PlanetGalleryElement {
  private data: PlanetItem[] = [];
  private selection: string[] = [];
  labels: Partial<PlanetLabels> = {};
  itemWrites = 0;
  selectionWrites = 0;
  readonly mainCount = 2;
  readonly holdMs = 900;
  readonly planningCalls: {
    options: PlanetPlanningOptions;
    promise: Promise<PlanetPlanningResult>;
    resolve: (result: PlanetPlanningResult) => void;
    reject: (cause: Error) => void;
  }[] = [];

  get items() {
    return this.data;
  }
  set items(items: PlanetItem[]) {
    this.data = items;
    this.itemWrites += 1;
    this.selection = this.selection.filter((id) => items.some((item) => String(item.id) === id));
  }
  get selected() {
    return [...this.selection];
  }
  set selected(ids: string[]) {
    this.selection = [...ids];
    this.selectionWrites += 1;
  }
  focusItem() {}
  zoomOut() {}
  clearSelection() {
    this.emitSelection([]);
  }
  plan(options: PlanetPlanningOptions) {
    let resolve!: (result: PlanetPlanningResult) => void;
    let reject!: (cause: Error) => void;
    const promise = new Promise<PlanetPlanningResult>((complete, fail) => {
      resolve = complete;
      reject = fail;
    });
    this.planningCalls.push({ options: { ...options }, promise, resolve, reject });
    return promise;
  }
  resetPlanning() {}
  finishPlanning(index = 0) {
    const call = this.planningCalls[index];
    const selected = this.selection.map((id) => this.data.find((item) => item.id === id)!);
    call.resolve({
      start: call.options.start,
      end: call.options.end,
      ids: [...this.selection],
      main: selected.slice(0, 2),
      extra: selected.slice(2),
    });
  }

  emitSelection(ids: string[]): PlanetSelectionDetail {
    this.selection = [...ids];
    const selected = ids.map((id) => this.data.find((item) => String(item.id) === id)!);
    const detail = { ids, main: selected.slice(0, 2), extra: selected.slice(2) };
    this.dispatchEvent(
      new CustomEvent('selectionchange', { bubbles: true, composed: true, detail }),
    );
    return detail;
  }
}

if (!customElements.get('planet-gallery')) customElements.define('planet-gallery', TestPlanet);
afterEach(cleanup);

const items: PlanetItem[] = [
  { id: '1', title: 'Вулканы' },
  { id: '2', title: 'Леса' },
  { id: '3', title: 'Животные' },
  { id: '4', title: 'Пляжи' },
];

it('initializes the provided web component once with native selection controls and local fonts', async () => {
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={vi.fn()}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.items).toEqual(items));
  expect(planet.selected).toEqual(['3', '1']);
  expect(planet.itemWrites).toBe(1);
  expect(planet.selectionWrites).toBe(1);
  expect(planet).toHaveAttribute('main-count', '2');
  expect(planet).toHaveAttribute('hold-ms', '900');
  expect(planet).toHaveAttribute('no-fonts');
  expect(planet).not.toHaveAttribute('no-repeat');
  expect(planet.labels.main).toBe('ГЛАВНЫЕ ИНТЕРЕСЫ');
});

it('forwards native priority order and never overwrites it on a parent render', async () => {
  const firstCallback = vi.fn();
  const nextCallback = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['1', '2']}
      onSelectionChange={firstCallback}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.itemWrites).toBe(1));
  let detail: PlanetSelectionDetail;
  act(() => {
    detail = planet.emitSelection(['3', '1', '2']);
  });
  expect(firstCallback).toHaveBeenCalledWith(detail!);
  view.rerender(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1', '2']}
      onSelectionChange={nextCallback}
    />,
  );
  expect(planet.selected).toEqual(['3', '1', '2']);
  expect(planet.itemWrites).toBe(1);
  expect(planet.selectionWrites).toBe(1);
  act(() => {
    planet.emitSelection(['1', '3', '2']);
  });
  expect(firstCallback).toHaveBeenCalledTimes(1);
  expect(nextCallback).toHaveBeenCalledWith({
    ids: ['1', '3', '2'],
    main: [items[0], items[2]],
    extra: [items[1]],
  });
});

it('supports an explicit reset without rebuilding the sphere dataset', async () => {
  const callback = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['1', '2']}
      onSelectionChange={callback}
      selectionResetKey={0}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.itemWrites).toBe(1));
  act(() => {
    planet.emitSelection(['3', '2', '1']);
  });
  view.rerender(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['2', '3']}
      onSelectionChange={callback}
      selectionResetKey={1}
    />,
  );
  expect(planet.selected).toEqual(['2', '3']);
  expect(planet.selectionWrites).toBe(2);
  expect(planet.itemWrites).toBe(1);
  expect(callback).toHaveBeenCalledTimes(1);
});

it('releases its event listener on unmount', async () => {
  const callback = vi.fn();
  const view = render(
    <PlanetInterestPicker items={items} initialSelectedIds={[]} onSelectionChange={callback} />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.itemWrites).toBe(1));
  view.unmount();
  planet.emitSelection(['3']);
  expect(callback).not.toHaveBeenCalled();
});

it('does not initialize a disconnected element when registration resolves after unmount', async () => {
  const view = render(
    <PlanetInterestPicker items={items} initialSelectedIds={['1']} onSelectionChange={vi.fn()} />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  view.unmount();
  await act(async () => {
    await Promise.resolve();
  });
  expect(planet.itemWrites).toBe(0);
  expect(planet.selectionWrites).toBe(0);
});

const request: PlanetPlanningRequest = {
  id: 1,
  start: '2027-03-01',
  end: '2027-03-07',
  nights: 6,
};

it('awaits native planning with the exact confirmed dates and preserved selection order', async () => {
  const complete = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1', '2']}
      onSelectionChange={vi.fn()}
      planningRequest={request}
      onPlanningComplete={complete}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  expect(planet.planningCalls[0].options).toEqual({
    start: '2027-03-01',
    end: '2027-03-07',
    nights: 6,
    duration: 1500,
    showResult: false,
  });
  expect(planet.selected).toEqual(['3', '1', '2']);
  expect(planet.inert).toBe(true);
  expect(complete).not.toHaveBeenCalled();
  await act(async () => planet.finishPlanning());
  expect(complete).toHaveBeenCalledExactlyOnceWith(1);
  expect(planet.itemWrites).toBe(1);
  expect(planet.selectionWrites).toBe(1);
});

it('does not replay planning in StrictMode or on cloned parent props and uses the latest callback', async () => {
  const firstComplete = vi.fn();
  const nextComplete = vi.fn();
  const selectionChange = vi.fn();
  const view = render(
    <StrictMode>
      <PlanetInterestPicker
        items={items}
        initialSelectedIds={['3', '1']}
        onSelectionChange={selectionChange}
        planningRequest={request}
        onPlanningComplete={firstComplete}
      />
    </StrictMode>,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  view.rerender(
    <StrictMode>
      <PlanetInterestPicker
        items={items}
        initialSelectedIds={['3', '1']}
        onSelectionChange={selectionChange}
        planningRequest={{ ...request }}
        onPlanningComplete={nextComplete}
      />
    </StrictMode>,
  );
  expect(planet.planningCalls).toHaveLength(1);
  expect(planet.inert).toBe(true);
  await act(async () => planet.finishPlanning());
  expect(firstComplete).not.toHaveBeenCalled();
  expect(nextComplete).toHaveBeenCalledExactlyOnceWith(1);
});

it('ignores a native planning completion after unmount and restores interaction', async () => {
  const complete = vi.fn();
  const error = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={vi.fn()}
      planningRequest={request}
      onPlanningComplete={complete}
      onPlanningError={error}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  view.unmount();
  expect(planet.inert).toBe(false);
  await act(async () => planet.finishPlanning());
  expect(complete).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});

it('ignores a late completion when its planning request was cleared', async () => {
  const complete = vi.fn();
  const selectionChange = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={selectionChange}
      planningRequest={request}
      onPlanningComplete={complete}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  view.rerender(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={selectionChange}
      planningRequest={null}
      onPlanningComplete={complete}
    />,
  );
  expect(planet.inert).toBe(false);
  await act(async () => planet.finishPlanning());
  expect(complete).not.toHaveBeenCalled();
});

it('rejects an overlapping replacement request rather than relabeling an old native result', async () => {
  const complete = vi.fn();
  const error = vi.fn();
  const selectionChange = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={selectionChange}
      planningRequest={request}
      onPlanningComplete={complete}
      onPlanningError={error}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  view.rerender(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={selectionChange}
      planningRequest={{ ...request, id: 2 }}
      onPlanningComplete={complete}
      onPlanningError={error}
    />,
  );
  expect(planet.planningCalls).toHaveLength(1);
  expect(error).toHaveBeenCalledExactlyOnceWith(2);
  await act(async () => planet.finishPlanning());
  expect(complete).not.toHaveBeenCalled();
});

it('reports native planning failure and removes the inert state', async () => {
  const complete = vi.fn();
  const error = vi.fn();
  const view = render(
    <PlanetInterestPicker
      items={items}
      initialSelectedIds={['3', '1']}
      onSelectionChange={vi.fn()}
      planningRequest={request}
      onPlanningComplete={complete}
      onPlanningError={error}
    />,
  );
  const planet = view.container.querySelector('planet-gallery') as TestPlanet;
  await waitFor(() => expect(planet.planningCalls).toHaveLength(1));
  await act(async () => planet.planningCalls[0].reject(new Error('Fixture animation failure')));
  expect(error).toHaveBeenCalledExactlyOnceWith(1);
  expect(complete).not.toHaveBeenCalled();
  expect(planet.inert).toBe(false);
});
