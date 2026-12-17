import { useEffect, useState } from 'react';
import { findCharacter } from '../letters/shapes.ts';
import type { Progress } from '../play/stars.ts';
import type { AttemptOwner } from '../reports/attempt.ts';
import type { Settings } from '../settings.ts';
import { sayCharacter } from '../sound/voice.ts';
import { loadAttempts } from '../storage/attempts.ts';
import { LetterGlyph } from '../ui/LetterGlyph.tsx';
import { gardenPlants, plantColour, STAGE_AT, type Plant, type PlantStage } from './garden.ts';

interface Props {
  /** The child's name for the heading; null for no child chosen. */
  name: string | null;
  owner: AttemptOwner;
  /** The saved progress counts of the child, or of tracing with no child chosen. */
  progress: Progress;
  settings: Settings;
  /** The character finished most recently since the app opened, whose plant blooms in; null to read it from the saved tracings. */
  newest: string | null;
  onBack: () => void;
}

const STAGE_WORDS: Record<PlantStage, string> = { sprout: 'a sprout', flower: 'a flower', 'big-flower': 'a big flower' };

/**
 * Letter Garden: one plant for each character the child has traced, grown
 * from the saved progress counts. The plant of the newest tracing blooms in,
 * and tapping a plant says its letter.
 */
export function GardenScreen({ name, owner, progress, settings, newest, onBack }: Props) {
  const plants = gardenPlants(progress);
  const blooming = useNewest(owner, newest);
  const [tapped, setTapped] = useState<{ char: string; n: number } | null>(null);

  const tap = (p: Plant) => {
    setTapped((t) => ({ char: p.char, n: (t?.n ?? 0) + 1 }));
    const def = findCharacter(p.char, settings);
    if (def) void sayCharacter(def, settings);
  };

  return (
    <main className="home garden-screen">
      <header className="home-head">
        <button type="button" onClick={onBack}>
          Back
        </button>
        <h1>{name ? `${name}'s garden` : 'My garden'}</h1>
      </header>
      <p className="garden-hint">
        Every letter you trace grows a plant. Trace it {STAGE_AT.flower} times for a flower, {STAGE_AT['big-flower']} times for a big flower.
      </p>
      <section className="garden-bed" aria-label="Garden">
        {plants.length === 0 ? (
          <p className="garden-empty">Trace a letter to plant your first seed.</p>
        ) : (
          plants.map((p) => {
            const def = findCharacter(p.char, settings);
            const isNew = p.char === blooming;
            return (
              <button
                key={p.char}
                type="button"
                className={['plant', `plant-${p.stage}`, isNew && 'plant-new'].filter(Boolean).join(' ')}
                aria-label={`${def?.name ?? p.char}, ${STAGE_WORDS[p.stage]}, traced ${p.traced} ${p.traced === 1 ? 'time' : 'times'}`}
                data-stage={p.stage}
                data-new={isNew ? 'true' : undefined}
                onClick={() => tap(p)}
              >
                <PlantDrawing key={tapped?.char === p.char ? tapped.n : 0} stage={p.stage} colour={plantColour(p.char)} wiggle={tapped?.char === p.char} />
                <span className="plant-sign">
                  <LetterGlyph char={p.char} variant={settings} />
                </span>
              </button>
            );
          })
        )}
      </section>
    </main>
  );
}

/** The newest finished tracing's character: the one given, else read from the owner's saved tracings. */
function useNewest(owner: AttemptOwner, given: string | null): string | null {
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    if (given) return;
    let live = true;
    loadAttempts(owner).then(
      (attempts) => {
        const latest = attempts.filter((a) => a.finished).reduce<(typeof attempts)[number] | null>((best, a) => (!best || a.startedAt > best.startedAt ? a : best), null);
        if (live) setSaved(latest?.char ?? null);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [owner, given]);
  return given ?? saved;
}

/** A plant drawn in code, standing on its soil at the bottom of a 120 × 170 box. */
function PlantDrawing({ stage, colour, wiggle }: { stage: PlantStage; colour: string; wiggle: boolean }) {
  const top = stage === 'sprout' ? 112 : stage === 'flower' ? 70 : 44;
  const petals = stage === 'big-flower' ? 8 : 6;
  const petalR = stage === 'big-flower' ? 17 : 12;
  const reach = stage === 'big-flower' ? 22 : 15;
  return (
    <svg className={wiggle ? 'plant-art plant-wiggle' : 'plant-art'} viewBox="0 0 120 170" aria-hidden="true">
      <ellipse cx="60" cy="160" rx="42" ry="9" className="plant-soil" />
      <g className="plant-grow">
        <path d={`M 60 158 C 58 ${(158 + top) / 2} 62 ${(158 + top) / 2} 60 ${top}`} className="plant-stem" />
        {stage === 'sprout' ? (
          <>
            <path d="M 60 124 C 46 112 36 116 34 122 C 44 130 54 128 60 124 Z" className="plant-leaf" />
            <path d="M 60 118 C 74 104 86 108 88 114 C 78 124 66 122 60 118 Z" className="plant-leaf" />
            <g className="plant-bloom" style={{ transformOrigin: `60px ${top}px` }}>
              <ellipse cx="60" cy={top - 2} rx="7" ry="9" fill={colour} className="plant-petal" />
            </g>
          </>
        ) : (
          <>
            <path d="M 60 140 C 44 128 32 132 30 138 C 42 148 54 146 60 140 Z" className="plant-leaf" />
            <path d="M 60 128 C 76 116 88 120 90 126 C 78 136 66 134 60 128 Z" className="plant-leaf" />
            {stage === 'big-flower' && (
              <>
                <path d="M 60 104 C 44 92 32 96 30 102 C 42 112 54 110 60 104 Z" className="plant-leaf" />
                <path d="M 60 92 C 76 80 88 84 90 90 C 78 100 66 98 60 92 Z" className="plant-leaf" />
              </>
            )}
            <g className="plant-bloom" style={{ transformOrigin: `60px ${top}px` }}>
              {Array.from({ length: petals }, (_, i) => {
                const a = (i / petals) * 2 * Math.PI;
                return <circle key={i} cx={60 + reach * Math.cos(a)} cy={top + reach * Math.sin(a)} r={petalR} fill={colour} className="plant-petal" />;
              })}
              <circle cx="60" cy={top} r={stage === 'big-flower' ? 14 : 10} className="plant-centre" />
            </g>
          </>
        )}
      </g>
    </svg>
  );
}
