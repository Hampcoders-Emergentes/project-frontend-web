import { Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from '@shared/presentation/components/icon/icon';

/**
 * Returns the items of one page of a list.
 * @param items - The whole list.
 * @param page - The 1-based page number.
 * @param pageSize - The number of items per page.
 * @returns The items of the page.
 */
export function pageOf<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/**
 * Returns the number of pages needed to show a list, at least one.
 * @param total - The number of items of the list.
 * @param pageSize - The number of items per page.
 * @returns The number of pages.
 */
export function pageCountOf(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * The page numbers to offer: always the first and last, plus one page on each side of the current one.
 * `null` stands for a run of hidden pages.
 */
export function pageWindow(page: number, pageCount: number): (number | null)[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((item) => item >= 1 && item <= pageCount)
    .sort((a, b) => a - b);
  return shown.flatMap((item, index) => (index > 0 && item - (shown[index - 1] ?? 0) > 1 ? [null, item] : [item]));
}

/**
 * Page navigation of a paginated list. It renders nothing when the list fits in one page and emits the
 * page the user selects; the parent owns the current page.
 */
@Component({
  imports: [TranslatePipe, Icon],
  selector: 'app-pagination',
  styleUrl: './pagination.css',
  templateUrl: './pagination.html',
})
export class Pagination {
  /** The current 1-based page. */
  readonly page = input.required<number>();
  readonly pageCount = input.required<number>();
  readonly pageChange = output<number>();

  /** The first, the last and the pages around the current one; `null` marks a gap. */
  protected readonly pages = computed(() => pageWindow(this.page(), this.pageCount()));

  protected select(page: number): void {
    if (page >= 1 && page <= this.pageCount() && page !== this.page()) {
      this.pageChange.emit(page);
    }
  }
}
