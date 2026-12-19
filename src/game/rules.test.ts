import { describe, expect, it } from 'vitest';
import { board, distance, neighbors, onBoard } from './hex';
import { applyCommand, initialBattle, legalMoves, legalTargets } from './rules';
import type { Battle, Command } from './rules';

function accepted(state: Battle, command: Command): Battle {
  const result = applyCommand(state, command);
  expect(result.ok, result.message).toBe(true);
  return result.state;
}

function rejected(state: Battle, command: Command): void {
  const before = structuredClone(state);
  const result = applyCommand(state, command);
  expect(result.ok).toBe(false);
  expect(result.message.length).toBeGreaterThan(0);
  expect(result.state).toBe(state);
  expect(state).toEqual(before);
}

describe('axial geometry', () => {
  it('creates the fixed board and only six axial neighbors', () => {
    expect(board).toHaveLength(25);
    expect(neighbors({ q: 2, r: 2 })).toEqual([
      { q: 3, r: 2 }, { q: 3, r: 1 }, { q: 2, r: 1 },
      { q: 1, r: 2 }, { q: 1, r: 3 }, { q: 2, r: 3 },
    ]);
    expect(distance({ q: 2, r: 2 }, { q: 3, r: 3 })).toBe(2);
    expect(distance({ q: 2, r: 2 }, { q: 3, r: 1 })).toBe(1);
    expect(distance({ q: 0, r: 0 }, { q: 4, r: 4 })).toBe(8);
  });
  it('clips board edges and rejects noninteger coordinates', () => {
    expect(neighbors({ q: 0, r: 0 })).toEqual([{ q: 1, r: 0 }, { q: 0, r: 1 }]);
    expect(neighbors({ q: 4, r: 4 })).toEqual([{ q: 4, r: 3 }, { q: 3, r: 4 }]);
    for (const hex of [{ q: -1, r: 2 }, { q: 5, r: 2 }, { q: 2, r: 5 }, { q: 1.5, r: 2 }, { q: NaN, r: 2 }]) {
      expect(onBoard(hex)).toBe(false);
    }
  });
});

describe('battle commands', () => {
  it('starts a fresh battle with independent state', () => {
    expect(initialBattle()).toEqual({
      characters: {
        player: { position: { q: 1, r: 2 }, health: 8, mana: 4 },
        opponent: { position: { q: 3, r: 2 }, health: 8, mana: 4 },
      }, turn: 'player', moved: false, winner: null,
    });
    expect(initialBattle().characters.player).not.toBe(initialBattle().characters.player);
  });
  it('allows one adjacent move, then attack, without mutating the old state', () => {
    const initial = initialBattle();
    const moved = accepted(initial, { type: 'move', actor: 'player', destination: { q: 2, r: 2 } });
    expect(initial).toEqual(initialBattle());
    expect(moved.turn).toBe('player');
    expect(moved.moved).toBe(true);
    expect(legalMoves(moved, 'player')).toEqual([]);
    rejected(moved, { type: 'move', actor: 'player', destination: { q: 2, r: 1 } });
    const hit = accepted(moved, { type: 'basic', actor: 'player', target: { q: 3, r: 2 } });
    expect(hit.characters.opponent.health).toBe(6);
    expect(hit.characters.player.mana).toBe(4);
    expect(hit.turn).toBe('opponent');
    expect(hit.moved).toBe(false);
    rejected(hit, { type: 'move', actor: 'player', destination: { q: 2, r: 1 } });
  });
  it('rejects off-board, self, distant and occupied moves atomically', () => {
    const state = initialBattle();
    for (const destination of [{ q: -1, r: 2 }, { q: 1, r: 2 }, { q: 4, r: 4 }, { q: 1.5, r: 2 }]) {
      rejected(state, { type: 'move', actor: 'player', destination });
    }
    const close = accepted(state, { type: 'move', actor: 'player', destination: { q: 2, r: 2 } });
    const next: Battle = { ...close, moved: false };
    expect(legalMoves(next, 'player')).not.toContainEqual({ q: 3, r: 2 });
    rejected(next, { type: 'move', actor: 'player', destination: { q: 3, r: 2 } });
  });
  it('permits skipping movement, and End Turn before or after movement', () => {
    const hit = accepted(initialBattle(), { type: 'ranged', actor: 'player', target: { q: 3, r: 2 } });
    expect(hit.turn).toBe('opponent');
    expect(hit.characters.opponent.health).toBe(5);
    for (const state of [initialBattle(), accepted(initialBattle(), { type: 'move', actor: 'player', destination: { q: 2, r: 2 } })]) {
      const ended = accepted(state, { type: 'end', actor: 'player' });
      expect(ended.turn).toBe('opponent');
      expect(ended.moved).toBe(false);
      expect(ended.characters).toEqual(state.characters);
      const next = accepted(ended, { type: 'end', actor: 'opponent' });
      expect(next.turn).toBe('player');
      expect(next.moved).toBe(false);
    }
  });
  it('rejects wrong actor, empty/self targets and out-of-range attacks', () => {
    const state = initialBattle();
    rejected(state, { type: 'end', actor: 'opponent' });
    rejected(state, { type: 'basic', actor: 'player', target: { q: 3, r: 2 } });
    for (const type of ['basic', 'ranged'] as const) {
      for (const target of [{ q: 1, r: 2 }, { q: 2, r: 2 }, { q: 6, r: 2 }]) {
        rejected(state, { type, actor: 'player', target });
      }
    }
    const far: Battle = { ...state, characters: { ...state.characters, opponent: { ...state.characters.opponent, position: { q: 4, r: 2 } } } };
    rejected(far, { type: 'ranged', actor: 'player', target: { q: 4, r: 2 } });
    expect(legalTargets(far, 'player', 'ranged')).toEqual([]);
  });
  it('spends finite mana and rejects insufficient mana without ending the turn', () => {
    let state = initialBattle();
    for (let i = 0; i < 2; i++) {
      state = accepted(state, { type: 'ranged', actor: 'player', target: { q: 3, r: 2 } });
      state = accepted(state, { type: 'end', actor: 'opponent' });
    }
    expect(state.characters.player.mana).toBe(0);
    expect(state.characters.opponent.health).toBe(2);
    rejected(state, { type: 'ranged', actor: 'player', target: { q: 3, r: 2 } });
    expect(legalTargets(state, 'player', 'ranged')).toEqual([]);
    const oneMana: Battle = { ...state, characters: { ...state.characters, player: { ...state.characters.player, mana: 1 } } };
    rejected(oneMana, { type: 'ranged', actor: 'player', target: { q: 3, r: 2 } });
  });
  it.each(['player', 'opponent'] as const)('declares immediate %s victory, clamps health and rejects further input', actor => {
    const enemy = actor === 'player' ? 'opponent' : 'player';
    const start = initialBattle();
    const state: Battle = { ...start, turn: actor, characters: { ...start.characters, [enemy]: { ...start.characters[enemy], health: 1 } } };
    const won = accepted(state, { type: 'ranged', actor, target: state.characters[enemy].position });
    expect(won.winner).toBe(actor);
    expect(won.characters[enemy].health).toBe(0);
    expect(won.turn).toBe(actor);
    expect(legalMoves(won, actor)).toEqual([]);
    expect(legalTargets(won, actor, 'ranged')).toEqual([]);
    rejected(won, { type: 'end', actor });
    rejected(won, { type: 'move', actor, destination: { q: 2, r: 2 } });
    rejected(won, { type: 'ranged', actor, target: won.characters[enemy].position });
    expect(initialBattle().winner).toBeNull();
    expect(initialBattle().characters.player.health).toBe(8);
  });
});
