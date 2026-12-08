'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Trophy } from 'lucide-react';
import type { TestResultRecord } from '@/types';
import { Sparkline } from '@/components/reader/results/ResultBits';
import { beats, newestFirst } from '@/lib/result-history';
import { localDay, problemKeys } from '@/lib/profile-stats';
import { spring } from '@/lib/motion';

const relative = typeof Intl !== 'undefined' ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;
const STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3_600], ['minute', 60]];

/** "3 hours ago", "yesterday"; empty until the clock is read after mounting. */
export function timeAgo(timestamp: number, now: number) {
  if (!now || !relative) return '';
  const seconds = Math.round((now - timestamp) / 1000);
  for (const [unit, size] of STEPS) if (seconds >= size) return relative.format(-Math.floor(seconds / size), unit);
  return 'just now';
}

const mean = (values: number[]) => Math.round(values.reduce((total, value) => total + value, 0) / values.length);

/**
 * Your best and latest runs for the chosen test. Hovering (or focusing) it shows the fuller picture: the trend, best,
 * last run and average, and the keys missed most lately. Clicking opens the last result again.
 */
export function SpeedRecords({ subMode, rows, now, onOpen }: { subMode: string; rows: TestResultRecord[] | null; now: number; onOpen: (record: TestResultRecord) => void }) {
  const cardId = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // A short delay either way, so passing over the bar or crossing to the card never flickers it.
  const show = (value: boolean, delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(value), delay);
  };

  if (!rows) return null;
  if (!rows.length) return <p className="speed-records is-empty">No {subMode} results yet. Your best and most recent runs will appear here.</p>;

  const recent = newestFirst(rows);
  const last = recent[0];
  const best = recent.reduce((top, row) => (beats(row, top) ? row : top));
  const lastTen = recent.slice(0, 10);
  const today = now ? recent.filter(row => localDay(row.timestamp) === localDay(now)).length : 0;
  const missed: Record<string, number> = {};
  for (const row of lastTen) for (const [key, count] of Object.entries(row.errorKeys ?? {})) missed[key] = (missed[key] ?? 0) + count;
  const keys = problemKeys(missed, 5);
  const trend = recent.slice(0, 20).reverse().map(row => row.wpm);
  const lastAgo = timeAgo(last.timestamp, now);
  const openLast = () => { show(false, 0); onOpen(last); };

  return <div
    className="speed-records-wrap"
    onPointerEnter={event => { if (event.pointerType === 'mouse') show(true, 140); }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') show(false, 120); }}
    onFocus={() => show(true, 0)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) show(false, 0); }}
    onKeyDown={event => { if (event.key === 'Escape' && open) { event.stopPropagation(); show(false, 0); } }}
  >
    <button type="button" className="speed-records" onClick={openLast} aria-label={`Open your last ${subMode} result: ${last.wpm} wpm, ${last.accuracy}% accuracy${lastAgo ? `, ${lastAgo}` : ''}`} aria-describedby={open ? cardId : undefined}>
      <span className="speed-best">
        <Trophy aria-hidden="true" />
        <span><small>Personal best · {subMode}</small><strong>{best.wpm} wpm</strong><em>{best.accuracy}% accuracy · {rows.length} {rows.length === 1 ? 'run' : 'runs'}</em></span>
      </span>
      <span className="speed-recent-wrap">
        <span className="speed-recent-label">Recent</span>
        <span className="speed-recent">{recent.slice(0, 5).map(row => <span key={row.clientId} className={row === last ? 'is-last' : undefined}><strong>{row.wpm}</strong><small>{row.accuracy}%</small></span>)}</span>
        <span className="speed-records-open" aria-hidden="true"><ArrowUpRight /></span>
      </span>
    </button>

    <AnimatePresence>
      {open && <motion.div
        id={cardId}
        role="tooltip"
        className="speed-records-card glass glass-popover"
        // The card is a larger target for the same action; keyboard users have the bar's button.
        onClick={openLast}
        initial={{ opacity: 0, y: 6, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1, transition: spring.soft }}
        exit={{ opacity: 0, y: 4, scale: 0.99, transition: { duration: 0.12 } }}
      >
        <header className="speed-card-head">
          <span><small>Your {subMode} runs</small><strong>{rows.length} {rows.length === 1 ? 'run' : 'runs'}{now ? ` · ${today} today` : ''}</strong></span>
          {trend.length > 1 && <span className="speed-card-trend">
            <Sparkline values={trend} className="rr-spark" label={`Speed across your last ${trend.length} runs`} />
            <small>last {trend.length}</small>
          </span>}
        </header>
        <dl className="speed-card-figures">
          <div className="is-best"><dt>Personal best</dt><dd>{best.wpm}<small>wpm</small></dd><span>{best.accuracy}%{best.timestamp ? ` · ${timeAgo(best.timestamp, now)}` : ''}</span></div>
          <div><dt>Last run</dt><dd>{last.wpm}<small>wpm</small></dd><span>{last.accuracy}% · {lastAgo}</span></div>
          <div><dt>Average · last {lastTen.length}</dt><dd>{mean(lastTen.map(row => row.wpm))}<small>wpm</small></dd><span>{mean(lastTen.map(row => row.accuracy))}% accuracy</span></div>
        </dl>
        <p className="speed-card-detail">
          Last run: raw {last.rawWpm} wpm · {last.consistency}% consistency · {last.errors} {last.errors === 1 ? 'error' : 'errors'} · {Math.round(last.duration)}s
        </p>
        {keys.length > 0 && <div className="speed-card-keys">
          <small>Missed most lately</small>
          <span>{keys.map(item => <kbd key={item.key} title={`${item.count} ${item.count === 1 ? 'miss' : 'misses'}`}>{item.key === ' ' ? 'Space' : item.key.toUpperCase()}</kbd>)}</span>
        </div>}
        <footer className="speed-card-foot"><ArrowUpRight aria-hidden="true" />Click to open your last result</footer>
      </motion.div>}
    </AnimatePresence>
  </div>;
}
