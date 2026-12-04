import { Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { dateRangeProblem } from '@shared/domain/date-range';
import { AuditLogStore } from '@audit/application/audit-log.store';
import { type AuditEntry, type AuditFilter, isFailedAuditEntry } from '@audit/domain/model/audit-entry';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon, type IconName } from '@shared/presentation/components/icon/icon';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { fromLocalInputValue, toDateTimeLocalValue } from '@shared/presentation/forms/date-input';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const EMPTY: AuditFilter = { from: null, to: null, action: null, status: null, operatorId: null, resource: null, category: null, eventType: null, includeReads: false };
const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

type DatePreset = 'all' | 'today' | 'last7Days' | 'last31Days';

/** The window loaded first: recent events keep the first request light. */
const DEFAULT_PRESET: DatePreset = 'last7Days';

export interface AuditChangeRow {
  readonly field: string;
  readonly previous: string;
  readonly current: string;
}

/** An entry with its change rows, computed once per load instead of once per change detection. */
export interface AuditRow {
  readonly entry: AuditEntry;
  readonly changes: readonly AuditChangeRow[];
}

export interface AuditDayGroup {
  readonly key: string;
  readonly date: Date;
  readonly kind: 'today' | 'yesterday' | 'date';
  readonly rows: readonly AuditRow[];
}

type ActiveFilterKey = 'date' | 'category' | 'status' | 'eventType' | 'action' | 'resource' | 'operatorId' | 'includeReads';

/** A filter currently applied, shown as a removable chip. */
export interface AuditActiveFilter {
  readonly key: ActiveFilterKey;
  readonly labelKey: string;
  readonly value: string | null;
}

function presetRange(preset: DatePreset): { readonly from: Date; readonly to: Date } | null {
  if (preset === 'all') {
    return null;
  }
  const to = new Date();
  const from = new Date(to);
  if (preset === 'today') {
    from.setHours(0, 0, 0, 0);
  } else {
    from.setDate(from.getDate() - (preset === 'last7Days' ? 7 : 31));
  }
  return { from, to };
}

const CATEGORY_ICONS: Readonly<Record<string, IconName>> = {
  SECURITY: 'shield-check',
  ALERTS: 'bell-ringing',
  CONFIGURATION: 'tool',
  COMPLIANCE: 'file-check',
  OPERATIONS: 'wave-saw-tool',
  HTTP_READ: 'file',
};

const CHANNEL_ICONS: Readonly<Record<string, IconName>> = {
  Web: 'world',
  Mobile: 'device-mobile',
  IoT: 'cpu',
  System: 'robot',
};

function dayKey(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toChangeRows(entry: AuditEntry): readonly AuditChangeRow[] {
  if (!entry.changes) {
    return [];
  }
  return Object.entries(entry.changes).map(([field, diff]) => ({
    field,
    previous: formatChangeValue(diff.old),
    current: formatChangeValue(diff.new),
  }));
}

function formatChangeValue(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/** Store operational audit log with filters, day-grouped timeline and expandable details (US41). */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, Icon, StatePanel, LocalizedDatePipe, Pagination],
  selector: 'app-audit-log-view',
  styleUrl: './audit-log.css',
  templateUrl: './audit-log.html',
})
export class AuditLogView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AuditLogStore);
  private readonly translate = inject(TranslateService);

  protected readonly textFields = ['eventType', 'action', 'resource', 'operatorId'] as const;
  /** `UNAUTHORIZED` is omitted: the API never attributes a 401 to a store, so it never appears here. */
  protected readonly categories = ['SECURITY', 'ALERTS', 'CONFIGURATION', 'COMPLIANCE', 'OPERATIONS', 'HTTP_READ'] as const;
  protected readonly statuses = ['SUCCESS', 'FORBIDDEN', 'FAILED'] as const;
  protected readonly datePresets = ['all', 'today', 'last7Days', 'last31Days'] as const;

  private readonly initialRange = presetRange(DEFAULT_PRESET);

  protected readonly page = signal(1);
  protected readonly filter = signal<AuditFilter>({ ...EMPTY, ...this.initialRange });
  protected readonly rangeProblem = signal<string | null>(null);
  protected readonly advancedOpen = signal(false);
  protected readonly expandedId = signal<string | null>(null);
  protected readonly activeDatePreset = signal<DatePreset | 'custom'>(DEFAULT_PRESET);
  protected readonly failed = isFailedAuditEntry;

  protected readonly form = inject(NonNullableFormBuilder).group({
    eventType: [''],
    category: [''],
    includeReads: [false],
    action: [''],
    status: [''],
    resource: [''],
    operatorId: [''],
    from: [this.initialRange ? toDateTimeLocalValue(this.initialRange.from) : ''],
    to: [this.initialRange ? toDateTimeLocalValue(this.initialRange.to) : ''],
  });

  protected readonly activeFilters = computed<readonly AuditActiveFilter[]>(() => {
    const filter = this.filter();
    const chips: AuditActiveFilter[] = [];
    const preset = this.activeDatePreset();
    if (filter.from !== null && filter.to !== null) {
      chips.push({ key: 'date', labelKey: `audit.datePresets.${preset === 'all' ? 'custom' : preset}`, value: null });
    }
    if (filter.category) {
      chips.push({ key: 'category', labelKey: `audit.categories.${filter.category}`, value: null });
    }
    if (filter.status) {
      chips.push({ key: 'status', labelKey: `audit.statuses.${filter.status}`, value: null });
    }
    for (const field of this.textFields) {
      const value = filter[field];
      if (value) {
        chips.push({ key: field, labelKey: `audit.fields.${field}`, value });
      }
    }
    if (filter.includeReads) {
      chips.push({ key: 'includeReads', labelKey: 'audit.includeReads', value: null });
    }
    return chips;
  });

  protected readonly groupedEntries = computed<readonly AuditDayGroup[]>(() => {
    const items = this.store.entries.data()?.items ?? [];
    const today = dayKey(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterday = dayKey(yesterdayDate);

    const groups: AuditDayGroup[] = [];
    let currentKey: string | null = null;
    let currentRows: AuditRow[] = [];

    for (const entry of items) {
      const row: AuditRow = { entry, changes: toChangeRows(entry) };
      const key = dayKey(entry.timestamp);
      if (key !== currentKey) {
        currentKey = key;
        currentRows = [row];
        groups.push({
          key,
          date: entry.timestamp,
          kind: key === today ? 'today' : key === yesterday ? 'yesterday' : 'date',
          rows: currentRows,
        });
      } else {
        currentRows.push(row);
      }
    }
    return groups;
  });

  constructor() {
    whenChanged(this.storeId, () => this.load());
    redirectOnStoreNotFound(this.store.entries.error);
  }

  protected selectCategory(category: string): void {
    this.form.controls.category.setValue(category);
    this.apply();
  }

  protected selectStatus(status: string): void {
    this.form.controls.status.setValue(status);
    this.apply();
  }

  protected applyDatePreset(preset: DatePreset): void {
    this.activeDatePreset.set(preset);
    const range = presetRange(preset);
    this.form.patchValue({
      from: range ? toDateTimeLocalValue(range.from) : '',
      to: range ? toDateTimeLocalValue(range.to) : '',
    });
    this.apply();
  }

  protected removeFilter(key: ActiveFilterKey): void {
    if (key === 'date') {
      this.applyDatePreset('all');
      return;
    }
    if (key === 'includeReads') {
      this.form.controls.includeReads.setValue(false);
    } else {
      this.form.controls[key].setValue('');
    }
    this.apply();
  }

  protected onManualDateChange(): void {
    this.activeDatePreset.set('custom');
  }

  protected toggleAdvanced(): void {
    this.advancedOpen.update((open) => !open);
  }

  protected toggleExpand(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  protected apply(): void {
    const raw = this.form.getRawValue();
    const from = fromLocalInputValue(raw.from);
    const to = fromLocalInputValue(raw.to);
    let problem: string | null = null;
    if ((from === null) !== (to === null)) {
      problem = 'bothOrNeither';
    } else if (from !== null && to !== null) {
      problem = dateRangeProblem({ from, to });
    }
    this.rangeProblem.set(problem === null ? null : `shared.dateRange.${problem}`);
    if (problem !== null) {
      return;
    }
    this.filter.set({
      from,
      to,
      action: blankToNull(raw.action),
      status: blankToNull(raw.status),
      resource: blankToNull(raw.resource),
      operatorId: blankToNull(raw.operatorId),
      eventType: blankToNull(raw.eventType),
      category: blankToNull(raw.category),
      includeReads: raw.includeReads,
    });
    this.page.set(1);
    this.expandedId.set(null);
    this.load();
  }

  protected clear(): void {
    this.form.reset({ from: '', to: '' });
    this.activeDatePreset.set('all');
    this.apply();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.expandedId.set(null);
    this.load();
  }

  protected load(): void {
    this.store.load(this.storeId(), this.filter(), this.page());
  }

  protected categoryIcon(category: string): IconName {
    return CATEGORY_ICONS[category] ?? 'clipboard-list';
  }

  protected channelIcon(channel: string): IconName {
    return CHANNEL_ICONS[channel] ?? 'world';
  }

  protected statusTagClass(entry: AuditEntry): string {
    if (entry.status === 'UNAUTHORIZED' || entry.status === 'FORBIDDEN') {
      return 'ui-tag--warning';
    }
    return isFailedAuditEntry(entry) ? 'ui-tag--critical' : 'ui-tag--success';
  }

  protected eventLabel(eventType: string): string {
    const key = `audit.eventTypes.${eventType}`;
    const translated = this.translate.instant(key);
    return translated === key ? eventType : translated;
  }

  protected actorInitials(name: string | null): string {
    if (!name) {
      return '?';
    }
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
}
