import { distance, neighbors, onBoard, sameHex } from './hex';
import type { Hex } from './hex';

export type Side = 'player' | 'opponent';
export type Attack = 'basic' | 'ranged';
export interface Character {
  readonly position: Hex;
  readonly health: number;
  readonly mana: number;
}
export interface Battle {
  readonly characters: Readonly<Record<Side, Character>>;
  readonly turn: Side;
  readonly moved: boolean;
  readonly winner: Side | null;
}
export type Command =
  | { readonly type: 'move'; readonly actor: Side; readonly destination: Hex }
  | { readonly type: Attack; readonly actor: Side; readonly target: Hex }
  | { readonly type: 'end'; readonly actor: Side };
export type Result =
  | { readonly ok: true; readonly state: Battle; readonly message: string }
  | { readonly ok: false; readonly state: Battle; readonly message: string };

export const MAX_HEALTH = 8;
export const MAX_MANA = 4;
export const attacks = {
  basic: { damage: 2, cost: 0, range: 1, label: 'Basic attack' },
  ranged: { damage: 3, cost: 2, range: 2, label: 'Ranged ability' },
} as const;

export function otherSide(side: Side): Side {
  return side === 'player' ? 'opponent' : 'player';
}

export function initialBattle(): Battle {
  return {
    characters: {
      player: { position: { q: 1, r: 2 }, health: MAX_HEALTH, mana: MAX_MANA },
      opponent: { position: { q: 3, r: 2 }, health: MAX_HEALTH, mana: MAX_MANA },
    },
    turn: 'player',
    moved: false,
    winner: null,
  };
}

export function legalMoves(state: Battle, actor: Side): Hex[] {
  if (state.winner || state.turn !== actor || state.moved) return [];
  return neighbors(state.characters[actor].position)
    .filter(hex => !sameHex(hex, state.characters[otherSide(actor)].position));
}

export function attackError(state: Battle, actor: Side, type: Attack, target: Hex): string | null {
  if (state.winner) return 'The battle is over. Restart to play again.';
  if (state.turn !== actor) return 'Wait for your turn.';
  const enemy = state.characters[otherSide(actor)];
  if (!onBoard(target) || !sameHex(target, enemy.position)) return 'Target the enemy character, not an empty hex or yourself.';
  const ability = attacks[type];
  const separation = distance(state.characters[actor].position, target);
  if (separation < 1 || separation > ability.range) return `${ability.label} requires an enemy within ${ability.range} hex${ability.range === 1 ? '' : 'es'}.`;
  if (state.characters[actor].mana < ability.cost) return `Not enough mana: ${ability.label.toLowerCase()} costs ${ability.cost}.`;
  return null;
}

export function legalTargets(state: Battle, actor: Side, type: Attack): Hex[] {
  const target = state.characters[otherSide(actor)].position;
  return attackError(state, actor, type, target) === null ? [target] : [];
}

export function applyCommand(state: Battle, command: Command): Result {
  const reject = (message: string): Result => ({ ok: false, state, message });
  if (state.winner) return reject('The battle is over. Restart to play again.');
  if (state.turn !== command.actor) return reject('Wait for your turn.');
  const actor = command.actor;
  const enemy = otherSide(actor);
  if (command.type === 'end') {
    return { ok: true, state: { ...state, turn: enemy, moved: false }, message: `${actor === 'player' ? 'You' : 'Opponent'} ended the turn.` };
  }
  if (command.type === 'move') {
    if (state.moved) return reject('You can move only once per turn.');
    if (!onBoard(command.destination)) return reject('Choose a hex on the board.');
    if (sameHex(command.destination, state.characters[enemy].position)) return reject('That hex is occupied.');
    if (distance(state.characters[actor].position, command.destination) !== 1) return reject('Choose an adjacent hex marked with a +.');
    return {
      ok: true,
      state: {
        ...state, moved: true,
        characters: { ...state.characters, [actor]: { ...state.characters[actor], position: { ...command.destination } } },
      },
      message: `${actor === 'player' ? 'You' : 'Opponent'} moved to (${command.destination.q}, ${command.destination.r}).`,
    };
  }
  const error = attackError(state, actor, command.type, command.target);
  if (error) return reject(error);
  const ability = attacks[command.type];
  const health = Math.max(0, state.characters[enemy].health - ability.damage);
  return {
    ok: true,
    state: {
      characters: {
        ...state.characters,
        [actor]: { ...state.characters[actor], mana: state.characters[actor].mana - ability.cost },
        [enemy]: { ...state.characters[enemy], health },
      },
      turn: health === 0 ? actor : enemy,
      moved: false,
      winner: health === 0 ? actor : null,
    },
    message: `${actor === 'player' ? 'You' : 'Opponent'} used ${ability.label.toLowerCase()} for ${ability.damage} damage.`,
  };
}
