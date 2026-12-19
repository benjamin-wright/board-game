import { expect, it } from 'vitest';
import type { Hex } from './hex';
import { resolveOpponent } from './opponent';
import { initialBattle } from './rules';
import type { Battle } from './rules';

function setup(player: Hex, opponent: Hex, mana = 4): Battle {
  const initial = initialBattle();
  return {
    ...initial, turn: 'opponent',
    characters: {
      player: { ...initial.characters.player, position: player },
      opponent: { ...initial.characters.opponent, position: opponent, mana },
    },
  };
}

it('stays adjacent and prefers basic attack without spending mana', () => {
  const start = setup({ q: 2, r: 2 }, { q: 3, r: 2 });
  const result = resolveOpponent(start);
  expect(result.state.characters.opponent.position).toEqual({ q: 3, r: 2 });
  expect(result.state.characters.opponent.mana).toBe(4);
  expect(result.state.characters.player.health).toBe(6);
  expect(result.state.turn).toBe('player');
  expect(result.messages).toHaveLength(1);
  expect(start.characters.player.health).toBe(8);
});

it('moves closer and resolves ties in ascending q then r order', () => {
  const start = setup({ q: 1, r: 1 }, { q: 3, r: 2 });
  const first = resolveOpponent(start);
  expect(first.state.characters.opponent.position).toEqual({ q: 2, r: 2 });
  expect(first.state.characters.player.health).toBe(5);
  expect(first.state.characters.opponent.mana).toBe(2);
  expect(first).toEqual(resolveOpponent(start));
  const second = resolveOpponent(setup({ q: 4, r: 0 }, { q: 2, r: 2 }));
  expect(second.state.characters.opponent.position).toEqual({ q: 3, r: 1 });
  expect(second.state.characters.player.health).toBe(6);
});

it('moves from the initial position then attacks, never occupying the player hex', () => {
  const result = resolveOpponent({ ...initialBattle(), turn: 'opponent' });
  expect(result.state.characters.opponent.position).toEqual({ q: 2, r: 2 });
  expect(result.state.characters.player.position).toEqual({ q: 1, r: 2 });
  expect(result.state.characters.player.health).toBe(6);
  expect(result.messages).toHaveLength(2);
});

it('clips edge moves and ends its turn when too far away', () => {
  const result = resolveOpponent(setup({ q: 0, r: 0 }, { q: 4, r: 4 }));
  expect(result.state.characters.opponent.position).toEqual({ q: 3, r: 4 });
  expect(result.state.characters.player.health).toBe(8);
  expect(result.state.turn).toBe('player');
  expect(result.state.moved).toBe(false);
  expect(result.messages.at(-1)).toContain('ended the turn');
});

it('passes after movement when ranged mana is insufficient', () => {
  const result = resolveOpponent(setup({ q: 0, r: 2 }, { q: 3, r: 2 }, 1));
  expect(result.state.characters.opponent.position).toEqual({ q: 2, r: 2 });
  expect(result.state.characters.opponent.mana).toBe(1);
  expect(result.state.characters.player.health).toBe(8);
  expect(result.state.turn).toBe('player');
});

it('does not resolve on a player turn or after victory and ends immediately on lethal damage', () => {
  const initial = initialBattle();
  expect(resolveOpponent(initial)).toEqual({ state: initial, messages: [] });
  const over: Battle = { ...initial, winner: 'player', turn: 'opponent' };
  expect(resolveOpponent(over)).toEqual({ state: over, messages: [] });
  const start = setup({ q: 1, r: 2 }, { q: 2, r: 2 });
  const result = resolveOpponent({ ...start, characters: { ...start.characters, player: { ...start.characters.player, health: 1 } } });
  expect(result.state.winner).toBe('opponent');
  expect(result.state.characters.player.health).toBe(0);
  expect(result.state.turn).toBe('opponent');
  expect(result.messages).toHaveLength(1);
});
