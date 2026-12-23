// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ownsNavigationKeys } from './keyTargets';

describe('ownsNavigationKeys', () => {
  it('leaves arrow keys to inputs of every type, selects, text areas and editable text', () => {
    for (const type of ['text', 'number', 'range', 'checkbox', 'search']) {
      const input = document.createElement('input');
      input.type = type;
      expect(ownsNavigationKeys(input)).toBe(true);
    }
    expect(ownsNavigationKeys(document.createElement('select'))).toBe(true);
    expect(ownsNavigationKeys(document.createElement('textarea'))).toBe(true);
    const editable = document.createElement('div');
    editable.contentEditable = 'true';
    expect(ownsNavigationKeys(editable)).toBe(true);
  });
  it('leaves arrow keys to sliders, tab lists, list boxes, radio groups and combo boxes, and to their children', () => {
    for (const role of ['slider', 'tablist', 'listbox', 'radiogroup', 'combobox']) {
      const widget = document.createElement('div');
      widget.setAttribute('role', role);
      const child = document.createElement('button');
      widget.append(child);
      document.body.append(widget);
      expect(ownsNavigationKeys(widget)).toBe(true);
      expect(ownsNavigationKeys(child)).toBe(true);
      widget.remove();
    }
  });
  it('takes arrow keys on the page, the canvas and plain buttons', () => {
    expect(ownsNavigationKeys(document.body)).toBe(false);
    expect(ownsNavigationKeys(document.createElement('canvas'))).toBe(false);
    expect(ownsNavigationKeys(document.createElement('button'))).toBe(false);
    expect(ownsNavigationKeys(null)).toBe(false);
    expect(ownsNavigationKeys(window)).toBe(false);
  });
});
