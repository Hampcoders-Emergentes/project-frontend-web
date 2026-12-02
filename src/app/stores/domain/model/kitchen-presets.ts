/**
 * Preconfigured areas and equipment of a fast-food kitchen. Only ids live here: the labels are the
 * translation keys `stores.presets.area.<id>` and `stores.presets.equipment.<id>`, and the translated
 * label is what gets stored as the area or equipment name (the API takes free text).
 */
export interface AreaPreset {
  readonly id: string;
  readonly equipment: readonly string[];
}

export const FAST_FOOD_AREA_PRESETS: readonly AreaPreset[] = [
  { id: 'hotLine', equipment: ['griddle', 'convectionOven', 'grill', 'hood', 'heatLamp', 'microwave'] },
  { id: 'fryStation', equipment: ['industrialFryer', 'fryWarmer', 'oilFilter'] },
  { id: 'coldRoom', equipment: ['walkInCooler', 'walkInFreezer', 'verticalFridge', 'horizontalFreezer'] },
  { id: 'prep', equipment: ['prepTableFridge', 'slicer', 'mixer', 'foodProcessor'] },
  { id: 'beverages', equipment: ['sodaDispenser', 'iceMachine', 'shakeMachine', 'coffeeMachine'] },
  { id: 'frontCounter', equipment: ['pos', 'displayWarmer', 'drinkFridge', 'orderScreen'] },
  { id: 'dishwashing', equipment: ['dishwasher', 'waterHeater'] },
  { id: 'technicalRoom', equipment: ['mainPanel', 'ups', 'networkGateway'] },
];

/** Ids of the areas selected by default in the template dialog (the core production areas). */
export const DEFAULT_TEMPLATE_AREAS: readonly string[] = ['hotLine', 'fryStation', 'coldRoom', 'beverages', 'frontCounter'];

/** Case- and accent-insensitive key to compare names ("Cámara fría" equals "camara fria"). */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}

/** One area of a template to apply: reuse the existing area, or create it, then add the missing equipment. */
export interface TemplateAreaPlan {
  readonly name: string;
  readonly existingAreaId: string | null;
  readonly equipment: readonly string[];
}

/** Steps a plan will create (new areas plus new equipment), used for progress. */
export function templateStepCount(plan: readonly TemplateAreaPlan[]): number {
  return plan.reduce((total, area) => total + (area.existingAreaId === null ? 1 : 0) + area.equipment.length, 0);
}
