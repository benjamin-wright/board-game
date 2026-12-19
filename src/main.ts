import './style.css';
import { createBoard } from './board';
import type { Hex } from './game/hex';
import { resolveOpponent } from './game/opponent';
import { applyCommand, attackError, initialBattle, legalMoves, legalTargets, MAX_HEALTH, MAX_MANA } from './game/rules';
import type { Attack, Command, Side } from './game/rules';

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing application element: ${selector}`);
  return element;
}

requiredElement('#app').innerHTML = `
  <header><div><p class="eyebrow">ONE HERO. ONE RIVAL.</p><h1>Hex Duel</h1></div><button id="restart">Restart</button></header>
  <section class="characters" aria-label="Characters">
    <article class="character player-card"><h2>P &middot; You</h2><p>Health <strong id="player-health"></strong></p><p>Mana <strong id="player-mana"></strong></p></article>
    <article class="character opponent-card"><h2>E &middot; Opponent</h2><p>Health <strong id="opponent-health"></strong></p><p>Mana <strong id="opponent-mana"></strong></p></article>
  </section>
  <h2 id="turn" aria-live="polite"></h2>
  <p id="guidance"></p>
  <div id="board"></div>
  <p class="legend">P = you &middot; E = enemy &middot; + = move &middot; E! = target</p>
  <section aria-label="Battle controls">
    <div class="actions">
      <button id="move" aria-pressed="true">Move<span>Once per turn</span></button>
      <button id="basic" aria-pressed="false" aria-describedby="availability">Basic attack<span>2 damage &middot; adjacent</span></button>
      <button id="ranged" aria-pressed="false" aria-describedby="availability">Ranged ability<span>3 damage &middot; 2 mana &middot; range 2</span></button>
    </div>
    <p id="availability"></p>
    <div class="turn-controls"><button id="cancel">Cancel selection</button><button id="end">End Turn</button></div>
  </section>
  <section class="feedback" aria-label="Battle feedback">
    <p id="feedback" role="status" aria-live="polite" aria-atomic="true"></p>
    <ol id="history" aria-label="Recent actions"></ol>
  </section>
  <details><summary>How to play</summary><p>Tap your P character or Move, then a + hex. Moving is optional. Select an attack, then tap E! to hit the enemy. Attacking ends your turn. Cancel only clears selection; End Turn passes. Neither health nor mana regenerates. Defeat the enemy to win.</p><p>Both characters are the same class. Only the six hex neighbors are adjacent, not diagonals in the displayed rows. Ranged ability targets only the enemy at distance 1 or 2. The opponent moves toward you and prefers a basic attack.</p></details>
`;

type Selection = 'move' | Attack | null;
let state = initialBattle();
let selection: Selection = 'move';
let pendingOpponent: ReturnType<typeof setTimeout> | null = null;
let feedback = 'Your turn. Move or attack, or choose End Turn.';
let history: string[] = [];
const controls = {
  move: requiredElement<HTMLButtonElement>('#move'),
  basic: requiredElement<HTMLButtonElement>('#basic'),
  ranged: requiredElement<HTMLButtonElement>('#ranged'),
  cancel: requiredElement<HTMLButtonElement>('#cancel'),
  end: requiredElement<HTMLButtonElement>('#end'),
};
const updateBoard = createBoard(requiredElement('#board'), selectHex);

function playerCanAct(): boolean {
  return state.winner === null && state.turn === 'player' && pendingOpponent === null;
}

function render(): void {
  const active = playerCanAct();
  for (const side of ['player', 'opponent'] as const satisfies readonly Side[]) {
    requiredElement(`#${side}-health`).textContent = `${state.characters[side].health} / ${MAX_HEALTH}`;
    requiredElement(`#${side}-mana`).textContent = `${state.characters[side].mana} / ${MAX_MANA}`;
  }
  requiredElement('#turn').textContent = state.winner
    ? state.winner === 'player' ? 'Victory! You win.' : 'Defeat. Opponent wins.'
    : state.turn === 'player' ? 'Your turn' : 'Opponent turn - please wait';
  requiredElement('#guidance').textContent = state.winner ? 'Battle over. Restart for a fresh duel.'
    : !active ? 'The opponent is choosing a move and attack.'
    : selection === 'move' ? 'Tap a + hex to move once, or select an attack.'
    : selection === 'basic' || selection === 'ranged' ? 'Tap the enemy marked E! to attack. Cancel to change your choice.'
    : state.moved ? 'You moved. Select an attack or End Turn.' : 'Tap your P character or Move, choose an attack, or End Turn.';
  const basicError = attackError(state, 'player', 'basic', state.characters.opponent.position);
  const rangedError = attackError(state, 'player', 'ranged', state.characters.opponent.position);
  controls.move.disabled = !active || state.moved;
  controls.basic.disabled = !active || basicError !== null;
  controls.ranged.disabled = !active || rangedError !== null;
  controls.cancel.disabled = !active || selection === null;
  controls.end.disabled = !active;
  for (const type of ['move', 'basic', 'ranged'] as const) {
    controls[type].setAttribute('aria-pressed', String(selection === type));
  }
  requiredElement('#availability').textContent = !active ? ''
    : [basicError ? `Basic: ${basicError}` : '', rangedError ? `Ranged: ${rangedError}` : ''].filter(Boolean).join(' ');
  updateBoard(state, active && selection === 'move' ? legalMoves(state, 'player') : [],
    active && (selection === 'basic' || selection === 'ranged') ? legalTargets(state, 'player', selection) : [], active);
  requiredElement('#feedback').textContent = feedback;
  const list = requiredElement('#history');
  list.replaceChildren(...history.map(message => {
    const item = document.createElement('li');
    item.textContent = message;
    return item;
  }));
}

function remember(messages: readonly string[]): void {
  history = [...history, ...messages].slice(-4);
}

function submit(command: Command): void {
  if (!playerCanAct()) return;
  const result = applyCommand(state, command);
  feedback = result.message;
  if (!result.ok) {
    render();
    return;
  }
  state = result.state;
  remember([result.message]);
  selection = null;
  if (state.turn === 'opponent' && !state.winner) {
    pendingOpponent = setTimeout(() => {
      pendingOpponent = null;
      const result = resolveOpponent(state);
      state = result.state;
      remember(result.messages);
      feedback = result.messages.join(' ');
      selection = state.winner ? null : 'move';
      render();
    }, 450);
  }
  render();
}

function selectHex(hex: Hex): void {
  if (!playerCanAct()) return;
  if (selection === 'basic' || selection === 'ranged') {
    submit({ type: selection, actor: 'player', target: hex });
  } else if (hex.q === state.characters.player.position.q && hex.r === state.characters.player.position.r) {
    selection = state.moved ? null : 'move';
    feedback = state.moved ? 'You already moved. Choose an attack or End Turn.' : 'Choose an adjacent + hex.';
    render();
  } else if (selection === 'move') {
    submit({ type: 'move', actor: 'player', destination: hex });
  } else {
    feedback = 'Select Move or an attack first.';
    render();
  }
}

for (const type of ['move', 'basic', 'ranged'] as const) {
  controls[type].addEventListener('click', () => {
    if (!playerCanAct() || controls[type].disabled) return;
    selection = type;
    feedback = type === 'move' ? 'Choose an adjacent + hex.' : 'Choose the enemy marked E!.';
    render();
  });
}
controls.cancel.addEventListener('click', () => {
  if (!playerCanAct()) return;
  selection = null;
  feedback = 'Selection cancelled. No resources spent.';
  render();
});
controls.end.addEventListener('click', () => submit({ type: 'end', actor: 'player' }));
requiredElement('#restart').addEventListener('click', () => {
  if (pendingOpponent !== null) clearTimeout(pendingOpponent);
  pendingOpponent = null;
  state = initialBattle();
  selection = 'move';
  history = [];
  feedback = 'Fresh battle. Your turn.';
  render();
});
render();
