/** One operational audit entry of a store (US41). Reads are not logged unless the server enables it. */
export interface AuditEntry {
  readonly id: string;
  readonly userId: string | null;
  readonly action: string;
  readonly resource: string;
  readonly httpMethod: string;
  readonly path: string;
  readonly statusCode: number;
  readonly status: string;
  readonly ipAddress: string | null;
  readonly timestamp: Date;
  readonly eventType: string;
  readonly category: string;
  readonly summary: string;
  readonly actorName: string | null;
  readonly actorRole: string | null;
  readonly targetType: string | null;
  readonly targetId: string | null;
  readonly targetName: string | null;
  readonly changes: Readonly<Record<string, { readonly old: unknown; readonly new: unknown }>> | null;
  readonly clientChannel: string | null;
}

/** Audit filters; dates are a half-open range of at most 31 days (both or neither). */
export interface AuditFilter {
  readonly from: Date | null;
  readonly to: Date | null;
  readonly action: string | null;
  readonly status: string | null;
  readonly operatorId: string | null;
  readonly resource: string | null;
  readonly category: string | null;
  readonly eventType: string | null;
  readonly includeReads: boolean;
}

/** Whether the request failed (`4xx`/`5xx`). */
export function isFailedAuditEntry(entry: AuditEntry): boolean {
  return entry.statusCode >= 400;
}
