import { describe, expect, it } from 'vitest';
import { FAST_FOOD_AREA_PRESETS, nameKey, templateStepCount } from './kitchen-presets';

describe('kitchen presets', () => {
  it('compares names without case or accents', () => {
    expect(nameKey(' Cámara Fría ')).toBe(nameKey('camara fria'));
  });

  it('counts new areas plus new equipment, and nothing for an existing area without new equipment', () => {
    expect(
      templateStepCount([
        { name: 'Cocina caliente', existingAreaId: null, equipment: ['Plancha', 'Horno'] },
        { name: 'Cámara fría', existingAreaId: 'area-1', equipment: ['Congeladora'] },
      ]),
    ).toBe(4);
  });

  it('has unique preset ids and no empty areas', () => {
    const ids = FAST_FOOD_AREA_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(FAST_FOOD_AREA_PRESETS.every((preset) => preset.equipment.length > 0)).toBe(true);
  });
});
