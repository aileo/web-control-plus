import type { Rect, Size } from './types';

export const defaultProgramSize: Size = { w: 2, h: 2 };

export const programSizes: readonly Size[] = [
  { w: 1, h: 1 },
  defaultProgramSize,
];

export function isProgramSize<T extends object>(size: T): size is T & Size {
  return (
    'w' in size &&
    'h' in size &&
    programSizes.some(({ w, h }) => w === size.w && h === size.h)
  );
}

export type ProgramTile = Rect & {
  id: string;
  boardId: string;
  title: string;
  workspace: Record<string, unknown>;
};
