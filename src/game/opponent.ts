import { distance } from './hex';
import { applyCommand, legalMoves, legalTargets } from './rules';
import type { Battle, Command } from './rules';

export interface OpponentResult {
  readonly state: Battle;
  readonly messages: readonly string[];
}

export function resolveOpponent(initial: Battle): OpponentResult {
  if (initial.winner || initial.turn !== 'opponent') return { state: initial, messages: [] };
  let state = initial;
  const messages: string[] = [];
  const submit = (command: Command): void => {
    const result = applyCommand(state, command);
    if (!result.ok) throw new Error(`Opponent submitted an invalid command: ${result.message}`);
    state = result.state;
    messages.push(result.message);
  };
  if (distance(state.characters.opponent.position, state.characters.player.position) > 1) {
    const target = state.characters.player.position;
    const destination = [...legalMoves(state, 'opponent')].sort((a, b) =>
      distance(a, target) - distance(b, target) || a.q - b.q || a.r - b.r)[0];
    if (destination) submit({ type: 'move', actor: 'opponent', destination });
  }
  for (const type of ['basic', 'ranged'] as const) {
    const target = legalTargets(state, 'opponent', type)[0];
    if (target) {
      submit({ type, actor: 'opponent', target });
      return { state, messages };
    }
  }
  submit({ type: 'end', actor: 'opponent' });
  return { state, messages };
}
