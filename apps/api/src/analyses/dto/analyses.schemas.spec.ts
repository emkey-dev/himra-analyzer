import { createAnalysisSchema } from './analyses.schemas';

describe('createAnalysisSchema', () => {
  it('accepts a valid track id', () => {
    const result = createAnalysisSchema.safeParse({
      trackId: 'd696ee93-56a6-41f0-b43a-de02e6aa2b45',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid uuid', () => {
    const result = createAnalysisSchema.safeParse({ trackId: 'nope' });
    expect(result.success).toBe(false);
  });
});
