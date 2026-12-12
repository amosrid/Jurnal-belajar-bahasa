import type { ReactElement } from 'react';
import type { CompanionPose, CompanionSpecies } from '../lib/companion';
import {
  getSpriteMatrix,
  SPRITE_HEIGHT,
  SPRITE_PALETTE,
  SPRITE_WIDTH,
  type Matrix,
} from '../lib/shelfPetMatrices';

function renderMatrixRuns(matrix: Matrix): ReactElement[] {
  const rects: ReactElement[] = [];

  for (let y = 0; y < matrix.length; y++) {
    const row = matrix[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.') {
        x++;
        continue;
      }
      let runEnd = x + 1;
      while (runEnd < row.length && row[runEnd] === ch) {
        runEnd++;
      }
      const fill = SPRITE_PALETTE[ch];
      if (fill) {
        rects.push(
          <rect
            key={`${y}-${x}-${ch}`}
            x={x}
            y={y}
            width={runEnd - x}
            height={1}
            fill={fill}
          />
        );
      }
      x = runEnd;
    }
  }

  return rects;
}

interface ShelfPetSpritesProps {
  species: CompanionSpecies;
  pose: CompanionPose;
  size?: number;
  flipX?: boolean;
}

export function ShelfPetSprites({
  species,
  pose,
  size = 52,
  flipX = false,
}: ShelfPetSpritesProps) {
  const matrix = getSpriteMatrix(species, pose);
  const height = Math.round((size * SPRITE_HEIGHT) / SPRITE_WIDTH);

  return (
    <svg
      width={size}
      height={height}
      viewBox={`0 0 ${SPRITE_WIDTH} ${SPRITE_HEIGHT}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{
        display: 'block',
        transform: flipX ? 'scaleX(-1)' : undefined,
      }}
    >
      {renderMatrixRuns(matrix)}
    </svg>
  );
}
