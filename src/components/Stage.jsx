import { useMemo } from 'react';
import '../styles/v4-flagships.css';
import { useStage } from '../hooks/useStage';
import SnapHouse from './SnapHouse';
import { fill, put } from './counts';

/* A flagship's stage: the product itself, in its own type and colours, inside the
   page's cut-corner frame. Each is drawn from that product's live site (the
   sources are beside each `stage` object in content.js) and plays a short sample
   of what the product does. The words are in content.js; the counts come from the
   build's `scene`, which scripts/check-scenes.mjs ties to its metrics and story.

   A stage is one picture to a screen reader (role="img" with the `alt` from the
   content file); the facts it shows are in the text beside it. It plays as steps
   (hooks/useStage.js) and rests on the last one, which is also what the server
   renders and what a reader who asked for reduced motion sees. */

const on = (step, n) => (step >= n ? '' : undefined);

/* ---- PrismAI: the interviewer ----------------------------------------------- */

/* The mark from its site: three prisms round a fourth, upside down. */
function PrismMark({ className }) {
  return (
    <svg className={className} viewBox="60 40 1266 1100" aria-hidden="true" focusable="false">
      <path d="M632 105c27-47 94-47 121 0l158 273c27 47-7 105-61 105H535c-54 0-88-58-61-105z" />
      <path d="M1003 747c27-47 94-47 121 0l158 273c27 47-7 105-61 105H906c-54 0-88-58-61-105z" />
      <path d="M261 747c27-47 95-47 122 0l157 273c27 47-6 105-60 105H164c-54 0-87-58-60-105z" />
      <path className="ctr" d="M662 998c14 23 47 23 61 0l199-345c14-24-3-53-30-53H493c-27 0-43 29-30 53z" />
    </svg>
  );
}

const INTERVIEW_BEATS = [800, 1100, 1200, 1300, 1000, 900, 1500];

function Interview({ stage, scene }) {
  const [ref, step] = useStage(INTERVIEW_BEATS);
  const { resume, ask, answer, score } = stage;
  const asked = resume.lines[resume.asked];
  return (
    <div className="iv" ref={ref}>
      <header className="iv-top">
        <p className="iv-h">
          <PrismMark className="iv-mark" />
          {stage.headline}
        </p>
        <p className="iv-sub">{stage.sub}</p>
      </header>
      <div className="iv-grid">
        <div className="iv-paper">
          <p className="iv-tag">{resume.label}</p>
          <p className="iv-role">
            <b>{resume.role}</b>
            <span>{resume.years}</span>
          </p>
          <ul>
            {resume.lines.map((l, i) => (
              <li key={l} data-asked={i === resume.asked ? '' : undefined} data-on={i === resume.asked ? on(step, 1) : undefined}>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="iv-room">
          <p className="iv-bar">
            <i />
            {stage.kicker}
          </p>
          <div className="iv-ask" data-on={on(step, 2)}>
            <p className="iv-ask-k">
              <PrismMark className="iv-mini" />
              {ask.tag}
              <span>{ask.label}</span>
            </p>
            <p className="iv-ask-q">{ask.question}</p>
            <p className="iv-ask-r">
              {ask.says}
              <b>{asked}</b>
            </p>
            <p className="iv-said" data-on={on(step, 3)}>
              <span>{answer.label}</span>
              {answer.text}
            </p>
          </div>
          <div className="iv-score" data-on={on(step, 4)}>
            <p className="iv-score-k">{score.label}</p>
            {score.topics.map((t, i) => (
              <div className="iv-topic" key={t.name} data-on={on(step, 4 + i)}>
                <p className="iv-topic-h">
                  <b>{t.name}</b>
                  <span className="iv-dots" role="presentation">
                    {Array.from({ length: scene.of }, (_, k) => (
                      <i key={k} data-full={k < scene[t.key] ? '' : undefined} />
                    ))}
                  </span>
                  <span>{put(score.rating, { n: scene[t.key], of: scene.of })}</span>
                </p>
                {t.quote && (
                  <p className="iv-topic-q">
                    {t.quote}
                    <span>{t.at}</span>
                  </p>
                )}
              </div>
            ))}
            <p className="iv-decides" data-on={on(step, 6)}>
              {score.decides}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- DuelWise: the clubhouse and one match ---------------------------------- */

const COLS = 7;
const ROWS = 6;
const CELL = 12;

/* Play the columns out: where each disc lands, and the four that win (if any).
   The line is found here, so the stage cannot crown a winner the moves did not make. */
function playOut(moves) {
  const heights = Array(COLS).fill(0);
  const grid = {};
  const discs = moves.map((col, i) => {
    const row = heights[col]++;
    const who = i % 2 ? 'ai' : 'you';
    grid[`${col},${row}`] = who;
    return { col, row, who };
  });
  const lastDisc = discs[discs.length - 1];
  let line = [];
  if (lastDisc) {
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ]) {
      const run = [[lastDisc.col, lastDisc.row]];
      for (const dir of [1, -1]) {
        for (let k = 1; k < 4; k++) {
          const c = lastDisc.col + dx * k * dir;
          const r = lastDisc.row + dy * k * dir;
          if (grid[`${c},${r}`] !== lastDisc.who) break;
          run.push([c, r]);
        }
      }
      if (run.length >= 4) line = run;
    }
  }
  return { discs, line, winner: line.length ? lastDisc.who : null };
}

function Match({ stage, scene }) {
  const { match, shelf } = stage;
  // Worked out once: the hook restarts whenever its beats change.
  const { discs, line, winner, beats } = useMemo(() => {
    const game = playOut(match.moves);
    return { ...game, beats: game.discs.map((d) => (d.who === 'you' ? 1000 : 700)) };
  }, [match.moves]);
  const [ref, step] = useStage(beats, 6500);
  const opponents = stage.opponents.slice(0, scene.opponents);
  const champion = opponents.find((o) => o.champion) ?? opponents[opponents.length - 1];
  const done = step >= discs.length;
  const turn = done ? 'done' : step % 2 ? 'ai' : 'you';
  const status = done && winner === 'ai' ? put(match.win, { name: champion.name }) : turn === 'ai' ? put(match.thinking, { name: champion.name }) : match.yourMove;
  const cx = (c) => 4 + c * CELL + CELL / 2;
  const cy = (r) => 10 + (ROWS - 1 - r) * CELL + CELL / 2;
  const won = new Set(line.map(([c, r]) => `${c},${r}`));
  return (
    <div className="duel" ref={ref}>
      <div className="duel-room">
        <img src={stage.room} alt="" width="688" height="384" loading="lazy" decoding="async" />
        <p className="duel-chalk">
          <span>{stage.board.label}</span>
          <b>
            {stage.board.agents} <i>{scene.agents}</i>
          </b>
          <b>
            {stage.board.humans} <i>{scene.humans}</i>
          </b>
        </p>
        <ul className="duel-plates">
          {opponents.map((o) => (
            <li key={o.id} style={{ '--x': `${o.x}%` }} data-champion={o.champion ? '' : undefined}>
              <b>{o.name}</b>
              <span>{put(stage.beaten, { n: scene[o.id] })}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="duel-copy">
        <div>
          <p className="duel-h">
            {stage.headline[0]}
            <em>{stage.headline[1]}</em>
          </p>
          <p className="duel-kicker">{stage.kicker}</p>
        </div>
        <span className="duel-step">{stage.step}</span>
      </div>
      <div className="duel-table">
        <svg className="duel-board" viewBox={`0 0 ${COLS * CELL + 8} ${ROWS * CELL + 14}`} aria-hidden="true" focusable="false">
          <rect className="duel-frame" x="0" y="6" width={COLS * CELL + 8} height={ROWS * CELL + 8} rx="5" />
          {Array.from({ length: COLS * ROWS }, (_, i) => (
            <circle className="duel-hole" key={i} cx={cx(i % COLS)} cy={cy(Math.floor(i / COLS))} r="4.4" />
          ))}
          {discs.map((d, i) => (
            <circle
              className="duel-disc"
              key={i}
              data-who={d.who}
              data-on={on(step, i + 1)}
              data-won={done && won.has(`${d.col},${d.row}`) ? '' : undefined}
              style={{ '--fall': `${-(cy(d.row) - 1)}px` }}
              cx={cx(d.col)}
              cy={cy(d.row)}
              r="4.4"
            />
          ))}
        </svg>
        <div className="duel-side">
          <p className="duel-game">
            <b>{match.game}</b>
            <span>{match.chip}</span>
          </p>
          <p className="duel-vs">
            <i data-who="you" />
            {match.you}
            <span>{match.versus}</span>
            <i data-who="ai" />
            {champion.name}
          </p>
          <p className="duel-status" data-turn={turn}>
            {status}
            {turn === 'ai' && <span className="duel-dots" />}
          </p>
          <p className="duel-record">
            <span>{put(match.elo, { name: champion.name })}</span>
          </p>
        </div>
        <p className="duel-shelf">
          <span>{fill(shelf.label, { games: scene.games })}</span>
          {shelf.games.slice(0, scene.games).map((g, i) => (
            <i key={g} data-game={i} data-playing={i === shelf.playing ? '' : undefined} title={g} />
          ))}
        </p>
      </div>
    </div>
  );
}

/* ---- SNAPBACK: the check ----------------------------------------------------- */

const CHECK_BEATS = [900, 700, 1100, 800, 800, 1000, 1300];

function Check({ stage, scene }) {
  const [ref, step] = useStage(CHECK_BEATS);
  const { card, tally } = stage;
  // The place is settled when the last photo locks; the record brings the other two.
  const shown = [5, 6, 6];
  const done = step >= 7;
  return (
    <div className="chk" ref={ref}>
      <div className="chk-copy">
        <p className="chk-kicker">{stage.kicker}</p>
        <p className="chk-h">{stage.headline}</p>
      </div>
      <div className="chk-ad" data-on={on(step, 1)}>
        <span className="chk-ad-k">{stage.ad.label}</span>
        <span className="chk-ad-photos">
          {[3, 4, 5].map((n, i) => (
            <i key={n} data-photo={i} data-gone={on(step, n)} />
          ))}
        </span>
        <p className="chk-ad-q">{stage.ad.quote}</p>
        <span className="chk-ad-btn">{stage.ad.action}</span>
      </div>
      <SnapHouse stage={stage} step={step} />
      <div className="chk-card">
        <div className="chk-band">
          <span className="chk-meta">{card.meta}</span>
          <p className="chk-verdict" data-done={done ? '' : undefined}>
            {done ? card.verdict : card.checking}
          </p>
        </div>
        <ul className="chk-rows">
          {card.rows.map((r, i) => (
            <li key={r.k} data-on={on(step, shown[i])}>
              <span className="chk-k">{r.k}</span>
              <span className="chk-t">{r.t}</span>
              <span className="chk-state" data-state={r.state}>
                <i />
                {r.chip}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="chk-tally" data-on={on(step, 7)}>
        <span className="chk-tally-k">{tally.label}</span>
        <p>
          <span className="chk-ticks">
            {Array.from({ length: scene.photos }, (_, i) => (
              <i key={i} data-placed={i < scene.placed ? '' : undefined} />
            ))}
          </span>
          {put(tally.real, scene)}
        </p>
        <p>
          <span className="chk-ticks" data-decoy="">
            {Array.from({ length: scene.decoys }, (_, i) => (
              <i key={i} data-placed={i < scene.decoysPlaced ? '' : undefined} />
            ))}
          </span>
          {put(tally.decoy, scene)}
        </p>
      </div>
    </div>
  );
}

const KINDS = { interview: Interview, match: Match, check: Check };

export default function Stage({ item }) {
  const Kind = item.scene && KINDS[item.scene.kind];
  if (!Kind || !item.stage) return null;
  return (
    <figure className="pstage" data-kind={item.scene.kind}>
      <div className="pstage-in" role="img" aria-label={item.stage.alt}>
        <Kind stage={item.stage} scene={item.scene} />
      </div>
      <figcaption className="pstage-cap">
        <span>{item.stage.site}</span>
        {item.stage.caption}
      </figcaption>
    </figure>
  );
}
