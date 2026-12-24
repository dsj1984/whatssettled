import { describe, expect, it } from 'vitest';
import { planetKeys, planetName, planetSuffix } from './planets.ts';

describe('names of planets', () => {
  it.each([
    ['HAT-P-1 Ab', 'HAT-P-1 A b'],
    ['Gliese 581 d', 'GJ 581 d'],
    ['Gl 48 b', 'GJ 48 b'],
    ["Kapteyn's Star b", 'Kapteyn b'],
    ['HW Vir (AB)b', 'HW Vir AB b'],
    ['alpha Cen B b', 'alf Cen Bb'],
  ])('reads %s and %s as one planet', (a, b) => {
    expect(planetName(a).key).toBe(planetName(b).key);
  });

  it.each([
    ['WASP-94 A b', 'WASP-94 B b'],
    ['K2-38 B', 'K2-38 b'],
    ['BD+20 1790 b', 'BD-20 1790 b'],
    ['TOI-4443 c', 'TOI-4443.01'],
    ['GJ 581 d', 'GJ 581 e'],
  ])('keeps %s apart from %s', (a, b) => {
    expect(planetName(a).key).not.toBe(planetName(b).key);
  });

  it('knows a planet of the main star without that star, and of no other star', () => {
    expect(planetKeys(['55 Cnc Ab'])).toEqual(['55cnc/a b', '55cnc b']);
    expect(planetKeys(['55 Cnc Bb'])).toEqual(['55cnc/b b']);
    expect(planetKeys(['HW Vir (AB)b'])).toEqual(['hwvir/ab b', 'hwvir b']);
  });

  it('finds what comes after the name of the star', () => {
    expect(
      ['HD 1 Ab', 'HW Vir (AB)c', 'TOI-150.01', 'LkCa 15 b', 'Kepler-699 B'].map(planetSuffix),
    ).toEqual(['b', 'c', '.01', 'b', null]);
  });
});
