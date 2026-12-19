import { board, sameHex } from './game/hex';
import type { Hex } from './game/hex';
import type { Battle } from './game/rules';

const svgNS = 'http://www.w3.org/2000/svg';

function svgElement<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
  return document.createElementNS(svgNS, tag);
}

export function createBoard(container: HTMLElement, onSelect: (hex: Hex) => void) {
  const svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 252 168');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Battle board, 5 by 5 axial hexes');
  const cells = board.map(hex => {
    const x = 22 + Math.sqrt(3) * 20 * (hex.q + hex.r / 2);
    const y = 24 + 30 * hex.r;
    const group = svgElement('g');
    group.dataset.hex = `${hex.q},${hex.r}`;
    group.setAttribute('role', 'button');
    const polygon = svgElement('polygon');
    polygon.setAttribute('points', Array.from({ length: 6 }, (_, i) => {
      const angle = (60 * i - 30) * Math.PI / 180;
      return `${x + 19 * Math.cos(angle)},${y + 19 * Math.sin(angle)}`;
    }).join(' '));
    const symbol = svgElement('text');
    symbol.setAttribute('x', String(x));
    symbol.setAttribute('y', String(y + 1));
    symbol.setAttribute('class', 'cell-symbol');
    const coordinate = svgElement('text');
    coordinate.textContent = `${hex.q},${hex.r}`;
    coordinate.setAttribute('x', String(x));
    coordinate.setAttribute('y', String(y + 11));
    coordinate.setAttribute('class', 'cell-coordinate');
    group.append(polygon, symbol, coordinate);
    group.addEventListener('click', () => onSelect(hex));
    group.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect(hex);
      }
    });
    svg.append(group);
    return { hex, group, symbol };
  });
  container.append(svg);

  return (state: Battle, moves: readonly Hex[], targets: readonly Hex[], interactive: boolean) => {
    for (const { hex, group, symbol } of cells) {
      const player = sameHex(hex, state.characters.player.position);
      const opponent = sameHex(hex, state.characters.opponent.position);
      const move = moves.some(destination => sameHex(hex, destination));
      const target = targets.some(destination => sameHex(hex, destination));
      group.setAttribute('class', `cell${player ? ' player' : ''}${opponent ? ' opponent' : ''}${move ? ' legal-move' : ''}${target ? ' legal-target' : ''}`);
      group.setAttribute('tabindex', interactive ? '0' : '-1');
      group.setAttribute('aria-disabled', String(!interactive));
      group.setAttribute('aria-label', `Hex ${hex.q}, ${hex.r}: ${player ? 'Player' : opponent ? 'Opponent' : 'empty'}${move ? ', available move' : ''}${target ? ', valid enemy target' : ''}`);
      symbol.textContent = target ? 'E!' : player ? 'P' : opponent ? 'E' : move ? '+' : '';
    }
  };
}
