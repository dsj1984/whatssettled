import { describe, expect, it } from 'vitest';
import { animalNameKey } from './animals.ts';

const giraffe = {
  epithet: 'reticulata',
  author: 'de Winton',
  year: '1899',
  family: 'Giraffidae',
};

describe('animalNameKey', () => {
  it('is the same when an ending, initials or accents differ', () => {
    const key = animalNameKey(giraffe);
    expect(key).toBe('giraffidae-reticulat-winton-1899');
    expect(animalNameKey({ ...giraffe, epithet: 'reticulatus' })).toBe(key);
    expect(animalNameKey({ ...giraffe, author: 'W. E. de Winton' })).toBe(key);
    expect(animalNameKey({ ...giraffe, author: 'dé Wintôn' })).toBe(key);
  });

  it('uses the first author, and the one who gave the name rather than the editor', () => {
    const author = (text: string) => animalNameKey({ ...giraffe, author: text })?.split('-')[2];
    expect(author('J. A. Allen & F. M. Chapman')).toBe('allen');
    expect(author('Lunde, Musser, and Ziegler')).toBe('lunde');
    expect(author('B. H. Hodgson in Horsfield')).toBe('hodgson');
  });

  it('is null when a part is missing', () => {
    expect(animalNameKey({ ...giraffe, year: '' })).toBeNull();
    expect(animalNameKey({ ...giraffe, author: '' })).toBeNull();
    expect(animalNameKey({ ...giraffe, family: '' })).toBeNull();
  });
});
