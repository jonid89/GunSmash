export const ROOM_NAME = "game";

export const MESSAGE = {
  INPUT: "input",
  SHOT: "shot",
} as const;

export type MessageType = (typeof MESSAGE)[keyof typeof MESSAGE];

export const INPUT_BITS = {
  FIRE: 1 << 0,
  HARVEST: 1 << 1,
  INTERACT: 1 << 2,
} as const;

export type BuildIntent = {
  type: string;
  cellX: number;
  cellY: number;
};

export type PlayerInput = {
  seq: number;
  moveX: number;
  moveY: number;
  aim: number;
  isShooting: boolean;
  bits: number;
  build?: BuildIntent;
};

export type ShotEvent = {
  x: number;
  y: number;
  aim: number;
};
