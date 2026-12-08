'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, History, Minus, RotateCcw, Sparkles, Target, Trophy, Undo2, X } from 'lucide-react';
import { AnimatedNumber } from '@/components/ui/AnimatedNumber';
import { Segmented } from '@/components/ui/Segmented';
import { SpeedChart } from '@/components/typing/SpeedChart';
import { VirtualKeyboardHeatmap } from '@/components/typing/VirtualKeyboardHeatmap';
import { ComparisonChip, Sparkline } from '@/components/reader/results/ResultBits';
import { beats, loadResults, recentTrend, statsFromRecord, summariseAttempt } from '@/lib/result-history';
import { MODE_LABELS, plural } from '@/lib/profile-stats';
import { spring } from '@/lib/motion';
import type { KeyFeedback, TestResultRecord, TypingMode, TypingStats } from '@/types';

/** A group of earlier results the dialog can compare against. The first scope is the one shown first. */
export interface HistoryScope { id: string; label: string; match: (record: TestResultRecord) => boolean }

/** The run a section hands to the dialog, and where its history comes from. */
export interface ResultContext {
  record: TestResultRecord;
  /** The live figures of a run just finished; without them (a run reopened later) they are read from the record. */
  stats?: TypingStats;
  /** "Story · Part 3", "Speed test". */
  eyebrow: string;
  title: string;
  modes: TypingMode[];
  scopes: HistoryScope[];
}

interface ResultDialogProps {
  open: boolean;
  result: ResultContext;
  onClose: () => void;
  onRetry: () => void;
  onNext?: () => void;
  nextLabel?: string;
  /** Confetti for a fast run that has just finished (never for one reopened later). */
  celebrate?: boolean;
  onPractise?: (keys: string[]) => void;
  onOpenLesson?: (lessonId: string) => void;
}

const PAGE = 8;

const TREND: Record<KeyFeedback['trend'], { label: string; icon: React.ReactNode }> = {
  better: { label: 'Better than usual', icon: <ArrowUpRight aria-hidden="true" /> },
  worse: { label: 'Worse than usual', icon: <ArrowDownRight aria-hidden="true" /> },
  steady: { label: 'About usual', icon: <Minus aria-hidden="true" /> },
  new: { label: 'Not enough history yet', icon: <Sparkles aria-hidden="true" /> }
};

const dateTime = (timestamp: number) => new Date(timestamp).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const keyName = (key: string) => (key === ' ' ? 'SPACE' : key.toUpperCase());

/**
 * The full result, the same in every section: a run in detail (feedback, then the run itself) beside every earlier
 * run it can be compared with. Clicking an earlier run shows it in place of this one and marks it in the list.
 */
export function ResultDialog(props: ResultDialogProps) {
  if (!props.open || typeof document === 'undefined') return null;
  // Mounted only while open, so each opening starts on the run just finished.
  return createPortal(<DialogBody {...props} />, document.body);
}

function DialogBody({ result, onClose, onRetry, onNext, nextLabel = 'Continue', celebrate = false, onPractise, onOpenLesson }: ResultDialogProps) {
  const titleId = useId();
  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  const [records, setRecords] = useState<TestResultRecord[] | null>(null);
  const [scopeId, setScopeId] = useState(result.scopes[0]?.id ?? 'all');
  const [shown, setShown] = useState(PAGE);
  const [selectedId, setSelectedId] = useState(result.record.clientId);
  const [tab, setTab] = useState<'feedback' | 'details'>('feedback');
  // Narrow screens show one side at a time; wide screens show both side by side.
  const [pane, setPane] = useState<'attempt' | 'history'>('attempt');

  useEffect(() => {
    let live = true;
    void loadResults(result.modes).then(items => { if (live) setRecords(items); }).catch(() => { if (live) setRecords([]); });
    return () => { live = false; };
  }, [result]);

  const firstStats = result.stats;
  useEffect(() => {
    if (celebrate && firstStats && firstStats.wpm >= 60 && !reduce) confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
  }, [celebrate, firstStats, reduce]);

  // Focus starts on Retry when there is no next step (Enter retries), otherwise on Close; Tab stays inside and
  // Escape closes.
  const hasNext = Boolean(onNext);
  useEffect(() => {
    const dialog = dialogRef.current;
    queueMicrotask(() => dialog?.querySelector<HTMLElement>(hasNext ? '.rr-dialog-close' : '.results-retry')?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeRef.current(); return; }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [hasNext]);

  const scope = result.scopes.find(item => item.id === scopeId) ?? result.scopes[0];
  const scoped = useMemo(() => {
    const items = (records ?? []).filter(record => scope?.match(record) ?? true);
    return items.some(record => record.clientId === result.record.clientId) ? items : [result.record, ...items];
  }, [records, scope, result.record]);
  const best = scoped.reduce<TestResultRecord | null>((top, record) => (!top || beats(record, top) ? record : top), null);
  const average = scoped.length ? Math.round(scoped.reduce((total, record) => total + record.wpm, 0) / scoped.length) : 0;
  const averageAccuracy = scoped.length ? Math.round(scoped.reduce((total, record) => total + record.accuracy, 0) / scoped.length) : 0;

  // The run on the left: the one just finished, or an earlier one picked from the list.
  const isLatest = selectedId === result.record.clientId;
  const selected = isLatest ? result.record : (records?.find(record => record.clientId === selectedId) ?? result.record);
  const stats = isLatest && result.stats ? result.stats : statsFromRecord(selected);
  const summary = useMemo(() => summariseAttempt(selected, scoped), [selected, scoped]);
  const feedback = selected.detail?.feedback ?? null;
  const savedMisses = Object.entries(stats.errorHeatmap).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
  const weakKeys = feedback?.weak.map(item => item.key) ?? savedMisses.map(([key]) => key);
  const advice = feedback?.advice ?? (stats.accuracy < 92 ? 'Slow down a little: clean keystrokes build speed faster than corrections.' : 'A steady run. Keep the same easy rhythm.');
  const hasErrors = savedMisses.length > 0;
  // Only results saved before runs kept their detail (or synced from another device) lack the speed over time.
  const timelineMissing = !(isLatest && result.stats) && !selected.detail;

  const pick = (record: TestResultRecord) => { setSelectedId(record.clientId); setPane('attempt'); };
  const figures = [
    { label: 'Accuracy', value: `${stats.accuracy}%` },
    { label: 'Raw wpm', value: `${stats.rawWpm}` },
    { label: 'Consistency', value: `${stats.consistency}%` }
  ];
  const characters = [
    { label: 'Characters', value: stats.totalChars, tone: '' },
    { label: 'Correct', value: stats.correctChars, tone: 'is-correct' },
    { label: 'Incorrect', value: stats.incorrectChars, tone: 'is-incorrect' },
    { label: 'Missed', value: stats.missedChars, tone: '' }
  ];

  return <div className="rr-dialog-scrim" onClick={onClose}>
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="rr-dialog"
      onClick={event => event.stopPropagation()}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: spring.soft }}
    >
      <header className="results-head">
        <div>
          <p className="eyebrow">{isLatest ? result.eyebrow : `${MODE_LABELS[selected.mode] ?? 'Result'} · earlier attempt`}</p>
          <h2 id={titleId}>{isLatest ? result.title : selected.title ?? selected.subMode}</h2>
        </div>
        <div className="rr-dialog-head-side">
          <span className="results-time">{dateTime(selected.timestamp)} · {Math.round(stats.timeElapsed)}s</span>
          <button type="button" className="rr-icon rr-dialog-close" aria-label="Close results" onClick={onClose}><X aria-hidden="true" /></button>
        </div>
      </header>

      <div className="rr-dialog-tabs">
        <Segmented label="Show" layoutId="rr-pane" value={pane} options={[{ value: 'attempt', label: isLatest ? 'This attempt' : 'Selected attempt' }, { value: 'history', label: 'Previous results' }]} onChange={value => setPane(value as 'attempt' | 'history')} />
      </div>

      <div className="rr-dialog-body" data-pane={pane}>
        <section className="rr-dialog-section rr-dialog-attempt" aria-label={isLatest ? 'This attempt' : 'Selected attempt'}>
          {!isLatest && <div className="rr-viewing" role="status">
            <History aria-hidden="true" />
            <span>Showing an earlier attempt from <strong>{dateTime(selected.timestamp)}</strong></span>
            <button type="button" className="rr-link" onClick={() => setSelectedId(result.record.clientId)}><Undo2 aria-hidden="true" />Back to this attempt</button>
          </div>}
          <div className="results-hero">
            <div className="rr-dialog-wpm">
              <div className="results-wpm"><AnimatedNumber key={selected.clientId} value={stats.wpm} className="results-wpm-value" /><span className="results-wpm-unit">wpm</span></div>
              <ComparisonChip summary={summary} />
            </div>
            <div className="results-stats">
              {figures.map(item => <div key={item.label} className="results-stat"><small>{item.label}</small><strong>{item.value}</strong></div>)}
            </div>
          </div>

          <div className="results-tabs">
            <Segmented label="Detail" layoutId="rr-detail" value={tab} options={[{ value: 'feedback', label: 'Feedback' }, { value: 'details', label: 'This run' }]} onChange={value => setTab(value as 'feedback' | 'details')} />
          </div>

          {tab === 'feedback'
            ? <div className="results-feedback" key={`feedback-${selected.clientId}`}>
              <p className="results-advice"><Target aria-hidden="true" />{advice}</p>
              <section className="results-panel" aria-labelledby={`${titleId}-keys`}>
                <h3 id={`${titleId}-keys`}>Keys to work on</h3>
                {feedback && feedback.weak.length
                  ? <ul className="results-keylist" aria-label="Most missed keys">{feedback.weak.map(item => <li key={item.key}>
                    <kbd>{keyName(item.key)}</kbd>
                    <span className="results-keylist-figures">
                      <strong>{item.misses ? `${item.misses} of ${item.attempts} missed` : `${item.attempts} presses`}</strong>
                      {item.avgMs > 0 && <small>{item.avgMs} ms a press</small>}
                    </span>
                    <span className={`results-trend is-${item.trend}`} title={TREND[item.trend].label}>{TREND[item.trend].icon}<span>{TREND[item.trend].label}</span></span>
                  </li>)}</ul>
                  : !feedback && savedMisses.length
                    // Results saved before feedback was kept, or synced from another device, have only their missed keys.
                    ? <ul className="results-keylist" aria-label="Most missed keys">{savedMisses.map(([key, count]) => <li key={key}>
                      <kbd>{keyName(key)}</kbd>
                      <span className="results-keylist-figures"><strong>{plural(count, 'miss', 'misses')}</strong></span>
                    </li>)}</ul>
                    : <p className="results-clean">No key stood out. A clean, even run.</p>}
                {feedback?.finger && <p className="results-finger">Weakest finger: <strong>{feedback.finger.finger}</strong>{feedback.finger.misses ? ` · ${plural(feedback.finger.misses, 'miss', 'misses')}` : ''}{feedback.finger.avgMs ? ` · ${feedback.finger.avgMs} ms` : ''}</p>}
                {(onPractise && weakKeys.length > 0) || (onOpenLesson && feedback?.lesson)
                  ? <div className="results-panel-actions">
                    {onPractise && weakKeys.length > 0 && <button type="button" className="rs-btn" onClick={() => onPractise(weakKeys)}><Target aria-hidden="true" />Practise {weakKeys.map(keyName).join(' ')}</button>}
                    {onOpenLesson && feedback?.lesson && <button type="button" className="rs-btn" onClick={() => onOpenLesson(feedback.lesson!.id)}><BookOpen aria-hidden="true" />Lesson: {feedback.lesson.title}</button>}
                  </div>
                  : null}
              </section>
            </div>
            : <div className="results-details" key={`details-${selected.clientId}`}>
              <SpeedChart stats={stats} className="results-chart rr-dialog-chart" />
              {timelineMissing && <p className="results-clean">Speed over time was not saved for this attempt, so the line runs straight to the finish.</p>}
              <dl className="results-chars">
                {characters.map(item => <div key={item.label} className={item.tone}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
              </dl>
              {hasErrors
                ? <div className="rr-dialog-keys">
                  <h3>Missed keys</h3>
                  <VirtualKeyboardHeatmap errorHeatmap={stats.errorHeatmap} showFingers={false} label="Keys missed in this attempt" />
                </div>
                : <p className="results-clean">No missed keys. A clean run.</p>}
            </div>}
        </section>

        <section className="rr-dialog-section rr-dialog-history" aria-labelledby={`${titleId}-history`}>
          <div className="rr-history-head">
            <h3 id={`${titleId}-history`}>Previous results</h3>
            {result.scopes.length > 1 && <Segmented label="Compare with" layoutId="rr-scope" value={scope?.id ?? ''} options={result.scopes.map(item => ({ value: item.id, label: item.label }))} onChange={value => { setScopeId(value); setShown(PAGE); }} />}
          </div>
          <dl className="rr-history-summary">
            <div><dt>Best</dt><dd><strong>{best?.wpm ?? stats.wpm}</strong><small>wpm</small></dd></div>
            <div><dt>Average</dt><dd><strong>{average}</strong><small>wpm · {averageAccuracy}%</small></dd></div>
            <div><dt>Attempts</dt><dd><strong>{scoped.length}</strong></dd></div>
            <div className="rr-history-trend"><dt>Trend</dt><dd>{scoped.length > 1 ? <Sparkline values={recentTrend(scoped, 20)} className="rr-spark is-wide" label="Speed across recent attempts" /> : <small>Needs two attempts</small>}</dd></div>
          </dl>
          {records === null
            ? <div className="rr-history-loading" aria-hidden="true"><span /><span /><span /></div>
            : <ol className="rr-history">
              {scoped.slice(0, shown).map(record => {
                const latest = record.clientId === result.record.clientId;
                const picked = record.clientId === selected.clientId;
                return <li key={record.clientId} className={[latest && 'is-current', picked && 'is-selected'].filter(Boolean).join(' ') || undefined}>
                  <button type="button" className="rr-history-row" aria-pressed={picked} onClick={() => pick(record)} aria-label={`${record.title ?? record.subMode}, ${latest ? 'this attempt' : dateTime(record.timestamp)}: ${record.wpm} wpm, ${record.accuracy}% accuracy`}>
                    <span className="rr-history-name">
                      <strong>{record.title ?? record.subMode}</strong>
                      <small>{latest ? 'This attempt' : dateTime(record.timestamp)}</small>
                    </span>
                    <span className="rr-history-badge">{best && record.clientId === best.clientId && <span className="rr-history-best"><Trophy aria-hidden="true" />Best</span>}</span>
                    <span className="rr-history-figure"><strong>{record.wpm}</strong><small>wpm</small></span>
                    <span className="rr-history-figure"><strong>{record.accuracy}%</strong><small>acc</small></span>
                  </button>
                </li>;
              })}
            </ol>}
          {scoped.length > shown && <button type="button" className="rs-btn rr-history-more" onClick={() => setShown(value => value + PAGE)}>Show more · {plural(scoped.length - shown, 'attempt')} left</button>}
        </section>
      </div>

      <div className="results-actions">
        <button type="button" className="rs-btn" onClick={onClose}>Close</button>
        <button type="button" className={`rs-btn results-retry${onNext ? '' : ' is-primary'}`} onClick={onRetry}><RotateCcw aria-hidden="true" />Retry{!onNext && <span className="results-keys" aria-hidden="true"><kbd>Enter</kbd></span>}</button>
        {onNext && <button type="button" className="rs-btn is-primary" onClick={onNext}>{nextLabel}<ArrowRight aria-hidden="true" /></button>}
      </div>
    </motion.div>
  </div>;
}
