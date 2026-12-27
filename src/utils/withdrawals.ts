export interface WithdrawalSeqLike {
  id: string;
  created_at: string;
  withdrawal_seq_id?: number | null;
  display_id?: string;
}

/**
 * Ensures every withdrawal has a unique sequential T-<n> display ID in chronological order.
 * Preserves the earliest row for each positive withdrawal_seq_id and reassigns NULL or
 * duplicate IDs sequentially after the highest valid ID.
 */
export function assignUniqueWithdrawalSeqIds<T extends WithdrawalSeqLike>(rows: T[]): (T & {
  withdrawal_seq_id: number;
  display_id: string;
})[] {
  const chronological = [...rows].sort((a, b) => {
    const diff = new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });

  let maxSeqId = 0;
  for (const w of chronological) {
    const seq = Number(w.withdrawal_seq_id);
    if (Number.isFinite(seq) && seq > maxSeqId) {
      maxSeqId = seq;
    }
  }

  const usedSeqIds = new Set<number>();
  const resolvedById = new Map<string, number>();

  for (const w of chronological) {
    const rawSeq = Number(w.withdrawal_seq_id);
    if (Number.isInteger(rawSeq) && rawSeq > 0 && !usedSeqIds.has(rawSeq)) {
      usedSeqIds.add(rawSeq);
      resolvedById.set(w.id, rawSeq);
    } else {
      maxSeqId += 1;
      usedSeqIds.add(maxSeqId);
      resolvedById.set(w.id, maxSeqId);
    }
  }

  return rows.map((w) => {
    const seq = resolvedById.get(w.id)!;
    return {
      ...w,
      withdrawal_seq_id: seq,
      display_id: `T-${seq}`,
    };
  });
}

