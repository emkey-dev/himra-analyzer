import { buildLineDiff } from './corrections.service';

describe('buildLineDiff', () => {
  it('marks added and removed lines', () => {
    const diff = buildLineDiff('a\nb\nc', 'a\nx\nc');
    expect(diff).toEqual([
      { type: 'same', text: 'a' },
      { type: 'removed', text: 'b' },
      { type: 'added', text: 'x' },
      { type: 'same', text: 'c' },
    ]);
  });
});
