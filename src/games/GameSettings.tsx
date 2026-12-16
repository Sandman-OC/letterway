import { GAME_TIMES, type GameTime, type Settings } from '../settings.ts';
import { gameTimeLabel } from './games.ts';

const TIME_VALUE = (t: GameTime) => (t === null ? 'none' : String(t));

/**
 * The reward games' switch and time limit, in the OT area only: the child's
 * own settings sheet does not show them.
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
    </section>
  );
}
