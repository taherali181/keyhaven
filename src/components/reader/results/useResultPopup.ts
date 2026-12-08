'use client';

import { useCallback, useEffect, useState } from 'react';
import { db } from '@/lib/db';
import { feedbackFor } from '@/lib/academy/feedback';
import { loadResults, resultDetail, summariseAttempt, type AttemptSummary } from '@/lib/result-history';
import type { TypingStats } from '@/types';
import type { HistoryScope, ResultContext } from '@/components/results/ResultDialog';

export type { HistoryScope };

/** A finished part as the toast and the results dialog show it. The first scope is the toast's. */
export interface ReaderResult extends ResultContext {
  stats: TypingStats;
  /** "Part 3 done", "Quote done". */
  heading: string;
  nextLabel: string;
  summary: AttemptSummary;
}

export type ResultView = 'toast' | 'chip' | 'hidden';

/**
 * Saves a finished part with its feedback and detail (so it can be reopened from the history), then works out how
 * it compares with earlier attempts in the first scope.
 */
export async function saveResult({ text, strict, ...input }: Omit<ReaderResult, 'summary'> & { text: string; strict: boolean }): Promise<ReaderResult> {
  const feedback = await feedbackFor(input.stats, text, strict).catch(() => null);
  const saved = { ...input.record, detail: resultDetail(input.stats, feedback) };
  const id = await db.testResults.add(saved);
  const record = { ...saved, id };
  const records = await loadResults(input.modes).catch(() => []);
  const scoped = records.filter(input.scopes[0]?.match ?? (() => true));
  return { ...input, record, summary: summariseAttempt(record, scoped.some(item => item.clientId === record.clientId) ? scoped : [...scoped, record]) };
}

export const focusTyping = () => document.querySelector<HTMLInputElement>('.reader-stage .typing-input')?.focus({ preventScroll: true });

/**
 * The result that rises from the bottom bar: shown when a part is finished, tucked into a chip once typing starts
 * again (or it's dismissed or left alone), and reopened from that chip.
 */
export function useResultPopup(typedLength: number, isFinished: boolean) {
  const [state, setState] = useState<{ result: ReaderResult | null; view: ResultView }>({ result: null, view: 'hidden' });
  const [detailsOpen, setDetailsOpen] = useState(false);

  const show = useCallback((result: ReaderResult) => setState({ result, view: 'toast' }), []);
  const collapse = useCallback(() => setState(current => (current.result ? { ...current, view: 'chip' } : current)), []);
  const reopen = useCallback(() => setState(current => (current.result ? { ...current, view: 'toast' } : current)), []);
  const openDetails = useCallback(() => setDetailsOpen(true), []);
  const closeDetails = useCallback(() => { setDetailsOpen(false); requestAnimationFrame(focusTyping); }, []);

  // Typing the next part (or the same part again) tucks the result away.
  const typing = typedLength > 0 && !isFinished;
  useEffect(() => {
    if (typing && state.view === 'toast') queueMicrotask(collapse);
  }, [typing, state.view, collapse]);

  return { result: state.result, view: state.view, detailsOpen, show, collapse, reopen, openDetails, closeDetails };
}

export type ResultPopupState = ReturnType<typeof useResultPopup>;
