import { describe, expect, it } from 'vitest';
import {
  computeAreaZones,
  computeSnapGuides,
  type EquipmentPlacement,
  findLayerConflicts,
  findOpenSlot,
  findOverlappingEquipmentIds,
  restack,
  rotateBox,
} from './store-layout';

function placed(
  id: string,
  areaId: string,
  x: number,
  y: number,
  width = 160,
  height = 80,
  zIndex = 0,
): EquipmentPlacement {
  return {
    equipmentId: id,
    name: `Equip ${id}`,
    areaId,
    areaName: `Area ${areaId}`,
    riskLevel: 'SAFE',
    box: { x, y, width, height, zIndex },
  };
}

describe('store-layout domain helpers', () => {
  it('detects overlapping equipment on the same zIndex but allows touching edges and different layers', () => {
    const equipment: EquipmentPlacement[] = [
      placed('a', '1', 0, 0, 100, 80, 0),
      placed('b', '1', 80, 40, 100, 80, 0),
      placed('c', '1', 100, 0, 100, 80, 1), // different zIndex
      placed('d', '1', 200, 0, 100, 80, 1), // touching edge with c
    ];
    const conflicts = findOverlappingEquipmentIds(equipment);
    expect([...conflicts].sort()).toEqual(['a', 'b']);
  });

  it('computes area zones around placed equipment clamped to the canvas', () => {
    const equipment: EquipmentPlacement[] = [
      placed('a', 'cold', 20, 30, 100, 60),
      placed('b', 'cold', 140, 40, 100, 60),
      { equipmentId: 'c', name: 'Unplaced', areaId: 'hot', areaName: 'Hot', riskLevel: 'SAFE', box: null },
    ];
    const zones = computeAreaZones(equipment, 1000, 600, 16);
    expect(zones).toHaveLength(1);
    expect(zones[0]).toMatchObject({
      areaId: 'cold',
      x: 4,
      y: 14,
      width: 252,
      height: 102,
    });
  });

  it('computes horizontal and vertical snap guides when edges or centers align', () => {
    const equipment: EquipmentPlacement[] = [
      placed('a', '1', 100, 100, 160, 80),
      placed('b', '1', 103, 240, 160, 80),
    ];
    const guides = computeSnapGuides('b', equipment[1].box!, equipment, 6);
    expect(guides).toContainEqual({ orientation: 'vertical', position: 100 });
    expect(guides).toContainEqual({ orientation: 'vertical', position: 180 });
  });

  it('reports the colliding layers with their equipment names', () => {
    const conflicts = findLayerConflicts([
      placed('a', '1', 0, 0, 100, 80, 2),
      placed('b', '1', 50, 0, 100, 80, 2),
      placed('c', '1', 400, 0, 100, 80, 0),
    ]);
    expect(conflicts).toEqual([{ zIndex: 2, names: ['Equip a', 'Equip b'] }]);
  });

  it('rotates around the center and keeps the box inside the canvas', () => {
    expect(rotateBox({ x: 100, y: 100, width: 160, height: 80, zIndex: 0 }, 1000, 600)).toMatchObject({
      x: 140,
      y: 60,
      width: 80,
      height: 160,
    });
    expect(rotateBox({ x: 0, y: 0, width: 160, height: 80, zIndex: 0 }, 1000, 600)).toMatchObject({ x: 40, y: 0 });
  });

  it('restacks behind or in front of the others, also from the lowest layer', () => {
    const back = restack([placed('a', '1', 0, 0), placed('b', '1', 0, 0, 160, 80, 1)], 'b', 'back');
    expect(back.map((item) => item.box?.zIndex)).toEqual([1, 0]);
    expect(restack(back, 'b', 'front').map((item) => item.box?.zIndex)).toEqual([1, 2]);
  });

  it('finds a free slot, or none when the canvas is full', () => {
    const layout = { canvasWidth: 400, canvasHeight: 300, equipment: [placed('a', '1', 20, 20, 180, 100)] };
    expect(findOpenSlot(layout, 180, 100)).toEqual({ x: 200, y: 20 });
    expect(findOpenSlot(layout, 400, 300)).toBeNull();
  });
});
