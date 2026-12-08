'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flag, PenLine } from 'lucide-react';
import { createRandom } from '@/lib/academy/generate';
import { generateRandomWords } from '@/data/word-lists';
import type { Quote, SpeedPrefs, TestResultRecord, TypingMode, TypingStats, UserSettings } from '@/types';
import { useTypingEngine } from '@/hooks/useTypingEngine';
import { TypingArea } from '@/components/typing/TypingArea';
import { LiveStatsBar } from '@/components/typing/LiveStatsBar';
import { ResultDialog, type ResultContext } from '@/components/results/ResultDialog';
import { LeaderboardView } from '@/components/analytics/LeaderboardView';
import { SectionHeader, type SectionFact } from '@/components/ui/SectionHeader';
import { SpeedRecords } from '@/components/speed-test/SpeedRecords';
import { beats, newestFirst, resultDetail } from '@/lib/result-history';
import { localDay } from '@/lib/profile-stats';
import { Segmented } from '@/components/ui/Segmented';
import { createClientId, db } from '@/lib/db';
import { syncEnabled } from '@/lib/sync-config';
import { getSessionUser } from '@/lib/session';
import { loadQuotes } from '@/lib/quotes';
import { analyseRun, applySpeedRun } from '@/lib/academy/feedback';
import { openAcademy } from '@/lib/reader-events';
import { MAX_CUSTOM_CHARS, QUOTE_LENGTHS, SPEED_MODES, TIME_OPTIONS, WORD_OPTIONS, ZEN_WORDS, pickQuote, practiceText, speedLabel, speedSubMode } from '@/lib/speed';

interface Challenge { challengeId: string; targetText: string }
const SPEED_MODES_ONLY: TypingMode[] = ['speed-test'];
type UpdateSetting = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void;

/** Your saved runs of one test setup; `version` changes after a run is saved, to reload them. */
function useSpeedHistory(subMode: string, version: number) {
  const [rows, setRows] = useState<TestResultRecord[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void db.testResults.where('mode').equals('speed-test').filter(record => record.subMode === subMode).toArray()
      .then(list => { if (!cancelled) setRows(list); })
      .catch(() => { if (!cancelled) setRows([]); });
    return () => { cancelled = true; };
  }, [subMode, version]);
  return rows;
}

/** The title bar's figures: best, the last ten runs against the ten before them, and runs today. */
function speedFacts(rows: TestResultRecord[] | null, now: number): SectionFact[] | undefined {
  if (!rows) return undefined;
  if (!rows.length) return [{ label: 'Best', value: '—' }, { label: 'Today', value: 'No runs yet' }];
  const recent = newestFirst(rows);
  const mean = (items: TestResultRecord[]) => Math.round(items.reduce((total, item) => total + item.wpm, 0) / items.length);
  const best = recent.reduce((top, row) => (beats(row, top) ? row : top));
  const lastTen = mean(recent.slice(0, 10));
  const before = recent.slice(10, 20);
  const change = before.length ? lastTen - mean(before) : 0;
  const today = now ? recent.filter(row => localDay(row.timestamp) === localDay(now)).length : 0;
  return [
    { label: 'Best', value: `${best.wpm} wpm` },
    { label: 'Last 10', value: `${lastTen} wpm${change ? ` ${change > 0 ? '↑' : '↓'}${Math.abs(change)}` : ''}`, tone: change > 0 ? 'up' : change < 0 ? 'down' : undefined },
    { label: 'Today', value: `${today} ${today === 1 ? 'run' : 'runs'}` }
  ];
}

export const SpeedTestView = ({ settings, onKeyPress, onUpdateSetting }: { settings: UserSettings; onKeyPress: (key: string) => void; onUpdateSetting: UpdateSetting }) => {
  const prefs = settings.speedPrefs;
  const { mode, time: timeConfig, words: wordConfig, punctuation, numbers } = prefs;
  const [view, setView] = useState<'test' | 'leaderboard'>('test');
  const [nonce, setNonce] = useState(0);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  /** The run the results dialog opens on; `stats` only for one just finished (a reopened run reads its record). */
  const [result, setResult] = useState<{ record: TestResultRecord; stats?: TypingStats; fresh: boolean } | null>(null);
  const [resultOpen, setResultOpen] = useState(false);
  const [recordsVersion, setRecordsVersion] = useState(0);
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [customDraft, setCustomDraft] = useState('');
  const startedRef = useRef(false);

  // Quotes load the first time Quote mode is chosen.
  useEffect(() => {
    if (mode !== 'quote' || quotes) return;
    let cancelled = false;
    void loadQuotes().then(list => { if (!cancelled) setQuotes(list); }).catch(() => { if (!cancelled) setQuotes([]); });
    return () => { cancelled = true; };
  }, [mode, quotes]);

  // The server and the first client render share a fixed seed, so hydration matches; a random seed follows at once.
  const [seed, setSeed] = useState('first-render');
  useEffect(() => { queueMicrotask(() => setSeed(Math.random().toString(36).slice(2))); }, []);
  const quote = useMemo(() => (mode === 'quote' && quotes ? pickQuote(quotes, prefs.quoteLength, createRandom(`${seed}:${nonce}:quote`)) : null), [mode, quotes, prefs.quoteLength, seed, nonce]);
  const customText = useMemo(() => practiceText(prefs.customText), [prefs.customText]);
  const localText = useMemo(() => {
    const random = createRandom(`${seed}:${nonce}`);
    if (mode === 'time') return generateRandomWords(Math.max(120, timeConfig * 7), punctuation, numbers, random);
    if (mode === 'words') return generateRandomWords(wordConfig, punctuation, numbers, random);
    if (mode === 'zen') return generateRandomWords(ZEN_WORDS, punctuation, numbers, random);
    if (mode === 'quote') return quote?.text ?? '';
    return customText;
  }, [mode, timeConfig, wordConfig, punctuation, numbers, nonce, seed, quote, customText]);

  // Signed-in time and word tests are checked by the server, which hands out the text.
  const ranked = mode === 'time' || mode === 'words';
  useEffect(() => {
    if (!ranked || !syncEnabled()) return;
    let cancelled = false;
    void getSessionUser().then(user => {
      if (!user || cancelled) return null;
      return fetch('/api/challenges', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'speed-test', configuration: { testType: mode, duration: timeConfig, wordCount: wordConfig, punctuation, numbers } }) });
    }).then(response => response?.ok ? response.json() : null).then(payload => { if (payload && !cancelled && !startedRef.current) setChallenge(payload); }).catch(() => {});
    return () => { cancelled = true; };
  }, [ranked, mode, timeConfig, wordConfig, punctuation, numbers, nonce]);

  const subMode = speedSubMode(prefs);
  const history = useSpeedHistory(subMode, recordsVersion);
  // The day is read after mounting (never while rendering on the server), and again after each run.
  const [now, setNow] = useState(0);
  useEffect(() => { queueMicrotask(() => setNow(Date.now())); }, [recordsVersion]);
  const targetText = (ranked ? challenge?.targetText : null) ?? localText;
  const complete = (stats: TypingStats) => {
    const clientId = createClientId();
    const challengeId = challenge?.challengeId;
    const base: TestResultRecord = { clientId, mode: 'speed-test', subMode, title: `Speed Test · ${subMode}`, wpm: stats.wpm, rawWpm: stats.rawWpm, accuracy: stats.accuracy, consistency: stats.consistency, duration: stats.timeElapsed, timestamp: Date.now(), errors: stats.incorrectChars, errorKeys: stats.errorHeatmap, totalChars: stats.totalChars, correctChars: stats.correctChars, incorrectChars: stats.incorrectChars, challengeId, visibility: 'private' };
    const text = targetText;
    const strict = settings.strictMode;
    // Every run also teaches the Academy which keys are slow or missed. The feedback, measured against the history
    // before this run, is saved with the result so the run can be reopened from the history later.
    void applySpeedRun(stats, text, strict)
      .then(({ before, state }) => analyseRun({ stats, text, strict, before, state }))
      .catch(() => null)
      .then(async feedback => {
        const record: TestResultRecord = { ...base, detail: resultDetail(stats, feedback) };
        setResult({ record, stats, fresh: true }); setResultOpen(true);
        await db.testResults.add(record);
        setRecordsVersion(value => value + 1);
        if (!challengeId) return;
        const response = await fetch('/api/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientResultId: clientId, challengeId, elapsedMs: Math.round(stats.timeElapsed * 1000), events: stats.evidence }) });
        if (!response.ok) return;
        const payload = await response.json();
        await db.testResults.where('clientId').equals(clientId).modify({ visibility: payload.result.visibility, syncedAt: Date.now() });
      })
      .catch(() => {});
  };
  const engine = useTypingEngine({ targetText, isTimed: mode === 'time', timeLimit: timeConfig, sessionKey: `${subMode}-${punctuation}-${numbers}-${nonce}-${challenge?.challengeId ?? 'guest'}-${quote?.id ?? ''}`, strictMode: settings.strictMode, onComplete: complete, onKeyPress: key => { startedRef.current = true; onKeyPress(key); } });
  const closeResult = () => {
    setResultOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.typing-input')?.focus());
  };
  /** The records bar reopens the last run: with its live figures if it was this visit's, otherwise from what was saved. */
  const openRecord = (record: TestResultRecord) => {
    setResult(current => (current?.record.clientId === record.clientId ? { ...current, fresh: false } : { record, fresh: false }));
    setResultOpen(true);
  };
  const testTitle = speedLabel(prefs);
  const resultContext = useMemo<ResultContext | null>(() => result && {
    record: result.record,
    stats: result.stats,
    eyebrow: 'Speed test',
    title: testTitle,
    modes: SPEED_MODES_ONLY,
    scopes: [
      { id: 'test', label: result.record.subMode, match: item => item.subMode === result.record.subMode },
      { id: 'all', label: 'All tests', match: () => true }
    ]
  }, [result, testTitle]);
  const restart = () => {
    startedRef.current = false; setResultOpen(false); setChallenge(null); setNonce(value => value + 1); engine.reset(timeConfig);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.typing-input')?.focus());
  };
  const restartRef = useRef(restart);
  useEffect(() => { restartRef.current = restart; });
  /** A new setup is remembered for next time and starts a fresh test. */
  const reconfigure = (patch: Partial<SpeedPrefs>) => {
    startedRef.current = false;
    onUpdateSetting('speedPrefs', { ...prefs, ...patch });
    setChallenge(null); setResultOpen(false); setNonce(value => value + 1); engine.reset();
  };
  const chooseMode = (next: SpeedPrefs['mode']) => {
    if (next === 'custom' && !customText) { setCustomDraft(prefs.customText); setEditing(true); }
    else setEditing(false);
    reconfigure({ mode: next });
  };
  const saveCustom = () => {
    if (!practiceText(customDraft)) return;
    setEditing(false);
    reconfigure({ mode: 'custom', customText: customDraft.slice(0, MAX_CUSTOM_CHARS) });
  };
  // Zen has no end of its own: Shift+Enter (or Finish) ends it.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (mode === 'zen' && event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      if (engine.isActive) engine.finishTest();
      return;
    }
    engine.handleKeyDown(event);
  };

  const showEditor = mode === 'custom' && (editing || !customText);
  // Tab then Enter starts a fresh test from anywhere on the test, mid-run or over the result. It listens on the
  // window's capture phase so Enter never reaches the typing input or a focused button, and Tab leaves focus in
  // the typing input rather than walking off to the next control.
  const shortcutLive = view === 'test' && !showEditor;
  useEffect(() => {
    if (!shortcutLive) return;
    let armed = false;
    const onKey = (event: KeyboardEvent) => {
      const plain = !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
      if (event.key === 'Tab' && plain) {
        armed = true;
        if ((event.target as Element | null)?.classList?.contains('typing-input')) event.preventDefault();
        return;
      }
      if (event.key === 'Enter' && plain && armed) {
        event.preventDefault(); event.stopPropagation();
        armed = false;
        restartRef.current();
        return;
      }
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) armed = false;
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [shortcutLive]);
  const lengthOptions = mode === 'time'
    ? { value: timeConfig, options: TIME_OPTIONS.map(value => ({ value, label: `${value}s` })) }
    : mode === 'words'
      ? { value: wordConfig, options: WORD_OPTIONS.map(value => ({ value, label: String(value) })) }
      : null;
  // How far through the run: the clock for time tests, the text for the rest; Zen has no end.
  const progress = mode === 'zen' ? undefined : mode === 'time' ? engine.timeElapsed / timeConfig : targetText.length ? engine.typed.length / targetText.length : 0;
  const statsAtTop = settings.liveStatsPosition !== 'corner';
  const textOptions = mode === 'time' || mode === 'words' || mode === 'zen';
  // The test setup lives in the live bar, after the figures: mode, then its length, then what the text holds.
  const controls = <>
    <Segmented label="Test mode" value={mode} options={SPEED_MODES} onChange={chooseMode} layoutId="speed-mode" />
    {mode !== 'custom' && <span className="live-bar-divider" aria-hidden="true" />}
    {lengthOptions && <Segmented label={mode === 'time' ? 'Seconds' : 'Words'} value={lengthOptions.value} options={lengthOptions.options} onChange={value => reconfigure(mode === 'time' ? { time: value } : { words: value })} layoutId="speed-length" />}
    {mode === 'quote' && <Segmented label="Quote length" value={prefs.quoteLength} options={QUOTE_LENGTHS.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} onChange={value => reconfigure({ quoteLength: value })} layoutId="speed-quote-length" />}
    {mode === 'zen' && <button type="button" className="speed-bar-btn is-finish" disabled={!engine.isActive} onClick={() => engine.finishTest()}><Flag aria-hidden="true" />Finish<kbd>Shift Enter</kbd></button>}
    {textOptions && <>
      <span className="live-bar-divider" aria-hidden="true" />
      <div className="speed-bar-toggles" role="group" aria-label="Text">
        <button type="button" className="speed-bar-btn is-glyph" aria-pressed={punctuation} aria-label="Punctuation" title="Punctuation" onClick={() => reconfigure({ punctuation: !punctuation })}>!?</button>
        <button type="button" className="speed-bar-btn is-glyph" aria-pressed={numbers} aria-label="Numbers" title="Numbers" onClick={() => reconfigure({ numbers: !numbers })}>123</button>
      </div>
    </>}
    {mode === 'custom' && !showEditor && <>
      <span className="live-bar-divider" aria-hidden="true" />
      <button type="button" className="speed-bar-btn" onClick={() => { setCustomDraft(prefs.customText); setEditing(true); }}><PenLine aria-hidden="true" />Edit text</button>
    </>}
  </>;
  const typing = engine.isActive && engine.typed.length > 0;
  const liveBar = <LiveStatsBar position="top" progress={statsAtTop ? progress : undefined} wpm={engine.wpm} accuracy={engine.accuracy} timeRemaining={engine.timeRemaining} timeElapsed={engine.timeElapsed} isTimed={mode === 'time'} onReset={statsAtTop ? restart : undefined} showLiveWpm={statsAtTop && settings.showLiveWpm} showLiveAccuracy={statsAtTop && settings.showLiveAccuracy} showTime={statsAtTop && settings.showLiveTime} showProgress={settings.showLiveProgress} controls={controls} dimControls={typing} />;
  const cornerStats = <LiveStatsBar position="corner" wpm={engine.wpm} accuracy={engine.accuracy} timeRemaining={engine.timeRemaining} timeElapsed={engine.timeElapsed} isTimed={mode === 'time'} onReset={restart} showLiveWpm={settings.showLiveWpm} showLiveAccuracy={settings.showLiveAccuracy} showTime={settings.showLiveTime} />;

  return <section className="speed-shell">
    <SectionHeader eyebrow="Practice against the clock" title="Speed" tabs={[{ id: 'test', label: 'Test' }, { id: 'leaderboard', label: 'Leaderboard' }]} active={view} onChange={setView} layoutId="speed-tab" facts={view === 'test' ? speedFacts(history, now) : undefined} settingsLabel={settings.zenMode ? undefined : 'Speed'} />
    {view === 'test' && liveBar}
    {view === 'leaderboard' ? <LeaderboardView speedOnly embedded /> : <div className="speed-stage">
      <div className="speed-focus">
        {showEditor
          ? <div className="speed-custom glass">
            <label htmlFor="speed-custom-text"><strong>Your practice text</strong><small>Paste or write anything. Curly quotes and long dashes become plain keys.</small></label>
            <textarea id="speed-custom-text" value={customDraft} maxLength={MAX_CUSTOM_CHARS} rows={6} placeholder="Paste a paragraph you want to get faster at…" onChange={event => setCustomDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); saveCustom(); } }} autoFocus />
            <div className="speed-custom-actions">
              <small>{customDraft.length.toLocaleString()} / {MAX_CUSTOM_CHARS.toLocaleString()}</small>
              {customText && <button type="button" className="rs-btn" onClick={() => setEditing(false)}>Cancel</button>}
              <button type="button" className="rs-btn is-primary" disabled={!practiceText(customDraft)} onClick={saveCustom}><Check aria-hidden="true" />Use this text</button>
            </div>
          </div>
          : targetText
            ? <TypingArea targetText={targetText} typed={engine.typed} isFinished={engine.isFinished} caretStyle={settings.caretStyle} font={settings.font} fontSize={settings.fontSize} wrapMode="whole-word" viewportLines={3} viewportMode="centered" lineHeight={1.8} onKeyDown={onKeyDown} onCompositionStart={engine.handleCompositionStart} onCompositionEnd={engine.handleCompositionEnd} onReset={restart} />
            : <div className="speed-loading"><span className="skeleton" aria-label="Choosing a quote" /></div>}
        {mode === 'quote' && quote && !showEditor && <p className="speed-attribution">— {quote.author}{quote.source ? <>, <cite>{quote.source}</cite></> : null}</p>}
      </div>
      <SpeedRecords subMode={subMode} rows={history} now={now} onOpen={openRecord} />
      {!statsAtTop && cornerStats}
      {resultContext && <ResultDialog
        open={resultOpen}
        result={resultContext}
        celebrate={result?.fresh}
        onRetry={restart}
        onClose={closeResult}
        onPractise={keys => openAcademy({ review: keys })}
        onOpenLesson={lessonId => openAcademy({ lessonId })}
      />}
    </div>}
  </section>;
};
