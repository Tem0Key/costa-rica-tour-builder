import { describe, expect, it } from 'vitest';
import { orderedInterests, selectionPreferences } from '../src/domain/interestSelection';

describe('ordered planet choice', () => {
  it('preserves the native reorder and gives its first two unique interests priority', () => {
    const ids = ['10', '3', '7', '2'];
    expect(selectionPreferences(ids)).toEqual({
      interestIds: ids,
      priorityInterestIds: ['10', '3'],
    });
    expect(selectionPreferences(['7', ...ids]).priorityInterestIds).toEqual(['7', '10']);
    expect(ids).toEqual(['10', '3', '7', '2']);
  });
  it('restores the entire draft order after the planner sorts its category sets', () => {
    expect(orderedInterests(['2', '3', '7', '10'], ['3', '10'], ['10', '3', '7', '2'])).toEqual([
      '10',
      '3',
      '7',
      '2',
    ]);
    expect(orderedInterests(['2', '3', '7', '10'], ['10', '3'])).toEqual(['10', '3', '2', '7']);
  });
  it('rejects unknown or duplicate UI IDs and supports clearing the selection', () => {
    expect(selectionPreferences(['99', '3', '3', '2']).interestIds).toEqual(['3', '2']);
    expect(orderedInterests(['3', '2'], ['3'], ['99', '2'])).toEqual(['2', '3']);
    expect(selectionPreferences([])).toEqual({ interestIds: [], priorityInterestIds: [] });
  });
});
