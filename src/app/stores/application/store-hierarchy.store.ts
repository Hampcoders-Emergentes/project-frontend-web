import { inject, Injectable, signal } from '@angular/core';
import { concatMap, forkJoin, from, map, of, switchMap, tap, toArray } from 'rxjs';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { type TemplateAreaPlan, templateStepCount } from '@stores/domain/model/kitchen-presets';
import type { Area, Equipment } from '@stores/domain/model/store-hierarchy';
import { StoreHierarchyPort } from '@stores/application/ports/stores-ports';
import {
  CreateAreaUseCase,
  CreateEquipmentUseCase,
  ListAreasUseCase,
  ListEquipmentUseCase,
} from '@stores/application/use-cases/store-hierarchy-use-cases';

/** An area with its equipment. */
export interface AreaNode {
  readonly area: Area;
  readonly equipment: readonly Equipment[];
}

/** The store -> area -> equipment tree of the active store (US08 setup). */
@Injectable({ providedIn: 'root' })
export class StoreHierarchyStore {
  private readonly listAreasUseCase = inject(ListAreasUseCase);
  private readonly listEquipmentUseCase = inject(ListEquipmentUseCase);
  private readonly createAreaUseCase = inject(CreateAreaUseCase);
  private readonly createEquipmentUseCase = inject(CreateEquipmentUseCase);
  private readonly port = inject(StoreHierarchyPort);

  readonly tree = new AsyncResource<readonly AreaNode[]>();
  readonly createAreaState = new MutationState();
  readonly createEquipmentState = new MutationState();
  readonly manageState = new MutationState();
  readonly templateState = new MutationState();
  private readonly progressSignal = signal<{ readonly done: number; readonly total: number } | null>(null);
  /** Steps created so far while a template is applied; null otherwise. */
  readonly templateProgress = this.progressSignal.asReadonly();

  load(storeId: string): void {
    this.tree.load(
      storeId,
      this.listAreasUseCase.execute(storeId).pipe(
        switchMap((areas) =>
          areas.length === 0
            ? of([])
            : forkJoin(
                areas.map((area) =>
                  this.listEquipmentUseCase.execute(storeId, area.id).pipe(map((equipment) => ({ area, equipment }))),
                ),
              ),
        ),
      ),
    );
  }

  /**
   * Creates the missing areas and equipment of a template, one request at a time (creations are not
   * idempotent, so nothing is retried). It stops at the first failure; either way the tree is reloaded so
   * it shows what was created.
   */
  applyTemplate(storeId: string, plan: readonly TemplateAreaPlan[], onDone: () => void): void {
    let done = 0;
    const total = templateStepCount(plan);
    const step = () => this.progressSignal.set({ done: ++done, total });
    this.progressSignal.set({ done: 0, total });
    const source = from(plan).pipe(
      concatMap((item) =>
        (item.existingAreaId !== null
          ? of(item.existingAreaId)
          : this.createAreaUseCase.execute(storeId, item.name).pipe(tap(step), map((area) => area.id))
        ).pipe(
          switchMap((areaId) =>
            from(item.equipment).pipe(concatMap((name) => this.createEquipmentUseCase.execute(storeId, areaId, name).pipe(tap(step)))),
          ),
        ),
      ),
      toArray(),
    );
    const finish = () => {
      this.progressSignal.set(null);
      this.load(storeId);
    };
    this.templateState.run(
      source,
      () => {
        finish();
        onDone();
      },
      finish,
    );
  }

  createArea(storeId: string, name: string, onCreated: () => void): void {
    this.createAreaState.run(this.createAreaUseCase.execute(storeId, name), (area) => {
      this.tree.patch((nodes) => [...nodes, { area, equipment: [] }]);
      onCreated();
    });
  }

  createEquipment(storeId: string, areaId: string, name: string, onCreated: () => void): void {
    this.createEquipmentState.run(this.createEquipmentUseCase.execute(storeId, areaId, name), (equipment) => {
      this.tree.patch((nodes) =>
        nodes.map((node) => (node.area.id === areaId ? { ...node, equipment: [...node.equipment, equipment] } : node)),
      );
      onCreated();
    });
  }

  renameArea(storeId: string, areaId: string, name: string, done: () => void): void {
    this.manageState.run(this.port.renameArea(storeId, areaId, name), (area) => {
      this.tree.patch((nodes) => nodes.map((node) => node.area.id === areaId ? { ...node, area } : node)); done();
    });
  }
  deleteArea(storeId: string, areaId: string, done: () => void): void {
    this.manageState.run(this.port.deleteArea(storeId, areaId), () => {
      this.tree.patch((nodes) => nodes.filter((node) => node.area.id !== areaId)); done();
    });
  }
  renameEquipment(storeId: string, areaId: string, equipmentId: string, name: string, done: () => void): void {
    this.manageState.run(this.port.renameEquipment(storeId, areaId, equipmentId, name), (equipment) => {
      this.tree.patch((nodes) => nodes.map((node) => node.area.id === areaId ?
        { ...node, equipment: node.equipment.map((item) => item.id === equipmentId ? equipment : item) } : node)); done();
    });
  }
  deleteEquipment(storeId: string, areaId: string, equipmentId: string, done: () => void): void {
    this.manageState.run(this.port.deleteEquipment(storeId, areaId, equipmentId), () => {
      this.tree.patch((nodes) => nodes.map((node) => node.area.id === areaId ?
        { ...node, equipment: node.equipment.filter((item) => item.id !== equipmentId) } : node)); done();
    });
  }
}
