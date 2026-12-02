import { highlightMatch, matchesQuery } from './highlight-match';

describe('matchesQuery', () => {
  it('ignores case and accents', () => {
    expect(matchesQuery('José Pérez', 'jose')).toBe(true);
    expect(matchesQuery('Lucía Fernández', 'FERNANDEZ')).toBe(true);
    expect(matchesQuery('Ethan Aliaga', 'zzz')).toBe(false);
  });

  it('matches everything for an empty or blank query', () => {
    expect(matchesQuery('Anyone', '')).toBe(true);
    expect(matchesQuery('Anyone', '   ')).toBe(true);
  });
});

describe('highlightMatch', () => {
  it('marks the matching part and keeps the original characters', () => {
    expect(highlightMatch('José Pérez', 'jos')).toEqual([
      { text: 'Jos', match: true },
      { text: 'é Pérez', match: false },
    ]);
  });

  it('marks every occurrence', () => {
    const parts = highlightMatch('45678912', '8');

    expect(parts.filter((p) => p.match)).toHaveLength(1);
    expect(parts.map((p) => p.text).join('')).toBe('45678912');
    expect(highlightMatch('banana', 'an').filter((p) => p.match)).toHaveLength(2);
  });

  it('returns the whole text unmarked when nothing matches or the query is empty', () => {
    expect(highlightMatch('Ethan', 'zz')).toEqual([{ text: 'Ethan', match: false }]);
    expect(highlightMatch('Ethan', '')).toEqual([{ text: 'Ethan', match: false }]);
  });

  it('keeps the text intact when the match is at the start or the end', () => {
    expect(highlightMatch('Ana', 'ana')).toEqual([{ text: 'Ana', match: true }]);
    expect(highlightMatch('Ana María', 'ía')).toEqual([
      { text: 'Ana Mar', match: false },
      { text: 'ía', match: true },
    ]);
  });
});
