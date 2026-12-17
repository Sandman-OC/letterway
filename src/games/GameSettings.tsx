import { GAME_TIMES, ROUND_LENGTHS, type GameTime, type RoundLength, type Settings } from '../settings.ts';
import { gameTimeLabel } from './games.ts';

const TIME_VALUE = (t: GameTime) => (t === null ? 'none' : String(t));
const ROUND_VALUE = (n: RoundLength) => (n === null ? 'no-end' : String(n));

/**
 * The reward games' switch and time limit, and the writing games' switch and
 * round length, in the OT area only: the child's own settings sheet does not
 * show them.
 */
export function GameSettings({ settings, onChange }: { settings: Settings; onChange: (s: Settings) => void }) {
  return (
    <section className="settings" aria-label="Reward games">
      <fieldset className="choice-group">
        <legend>After each tracing</legend>
        {[
          { on: true, label: 'Play a game' },
          { on: false, label: 'No games' },
        ].map((c) => (
          <label key={c.label} className={c.on === settings.games ? 'chip chip-on' : 'chip'}>
            <input type="radio" name="games" checked={c.on === settings.games} onChange={() => onChange({ ...settings, games: c.on })} />
            {c.label}
          </label>
        ))}
      </fieldset>
      {settings.games && (
        <fieldset className="choice-group">
          <legend>Game time</legend>
          {GAME_TIMES.map((t) => (
            <label key={TIME_VALUE(t)} className={t === settings.gameTime ? 'chip chip-on' : 'chip'}>
              <input type="radio" name="gameTime" value={TIME_VALUE(t)} checked={t === settings.gameTime} onChange={() => onChange({ ...settings, gameTime: t })} />
              {gameTimeLabel(t)}
            </label>
          ))}
        </fieldset>
      )}
      <p className="hint">
        Four games take turns: Bubbles, Tumble, Parade and Home again. Each plays with the pictures the child sees. In 5 stars mode a game
        plays after the fifth star. With no limit, the game ends when the child taps All done.
      </p>
      <fieldset className="choice-group">
        <legend>Writing games</legend>
        {[
          { on: true, label: 'On' },
          { on: false, label: 'Off' },
        ].map((c) => (
          <label key={c.label} className={c.on === settings.writingGames ? 'chip chip-on' : 'chip'}>
            <input type="radio" name="writingGames" checked={c.on === settings.writingGames} onChange={() => onChange({ ...settings, writingGames: c.on })} />
            {c.label}
          </label>
        ))}
      </fieldset>
      {settings.writingGames && (
        <fieldset className="choice-group">
          <legend>Letters a round</legend>
          {ROUND_LENGTHS.map((n) => (
            <label key={ROUND_VALUE(n)} className={n === settings.roundLength ? 'chip chip-on' : 'chip'}>
              <input type="radio" name="roundLength" value={ROUND_VALUE(n)} checked={n === settings.roundLength} onChange={() => onChange({ ...settings, roundLength: n })} />
              {n === null ? 'No end' : `${n} letters`}
            </label>
          ))}
        </fieldset>
      )}
      <p className="hint">
        Writing games open from the Games tile on the home screen. In Letter Show the child traces one letter again and again, and each
        tracing makes a scene act out a word that starts with it. A round ends with a bigger scene; with No end, the child leaves with Back.
        A round plays no reward game.
      </p>
    </section>
  );
}
