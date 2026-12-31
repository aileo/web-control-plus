import type { Rect } from './types';

export type ProgramTile = Rect & {
  id: string;
  boardId: string;
  title: string;
  workspace: Record<string, unknown>;
};
