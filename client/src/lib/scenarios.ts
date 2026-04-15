/*
 * Scenarios — Don't Starve-style open world
 *
 * The base world geometry (trees, rocks, campfire, chest, bushes) is
 * created directly in createSceneObjects() in ThreeScene.tsx.
 *
 * This scenario adds no additional geometry (build is a no-op) but
 * provides a looping patrol path that winds the player through the
 * key landmarks: campfire → chest → berry bushes → boulders → tree
 * clusters → back to campfire.
 */
import * as THREE from "three";

export interface Scenario {
  /** Build the geometry and add it to the group */
  build: (group: THREE.Group) => void;
  /** Waypoints for the looping patrol path (world-space) */
  path: Array<{ x: number; z: number }>;
  /** Starting position for the player (world-space) */
  playerStart: { x: number; z: number };
}

/**
 * Don't Starve Open World Patrol
 *
 * Landmarks (from createSceneObjects):
 *   Campfire:   (2, 2)
 *   Chest:      (-2, -2)
 *   Berry Bush: (3, -1), (-3, 3), (0, -5), (4, 5)
 *   Boulders:   (-4, -5), (5, -3), (-1, 7)
 *   Trees:      clusters at x=-7...-10, x=7...10
 */
export const corridorScenario: Scenario = {
  // No additional geometry — the base scene has everything
  build(_group: THREE.Group) {
    // intentionally empty — Don't Starve world is in createSceneObjects
  },

  // Looping patrol: start near campfire, wander through all landmarks
  path: [
    // Start — campfire area
    { x: 2, z: 2 },
    // Head to chest
    { x: 0, z: 0 },
    { x: -2, z: -2 },
    // Berry bush south
    { x: 0, z: -5 },
    // Boulder cluster south-left
    { x: -4, z: -5 },
    // Berry bush west
    { x: -3, z: 3 },
    // Approach left tree cluster
    { x: -6, z: 2 },
    { x: -8, z: 0 },
    // Loop back through centre
    { x: -5, z: 4 },
    { x: -3, z: 6 },
    // Berry bush north-east
    { x: 4, z: 5 },
    // Right tree cluster
    { x: 8, z: 3 },
    { x: 9, z: 0 },
    // Boulder cluster east
    { x: 5, z: -3 },
    // Berry bush east
    { x: 3, z: -1 },
    // Boulder north
    { x: -1, z: 7 },
    // Back to campfire
    { x: 1, z: 4 },
    { x: 2, z: 2 },
  ],

  playerStart: { x: 2, z: 2 },
};

// Keep openSpaceScenario export for backward compatibility
export const openSpaceScenario: Scenario = {
  build(_group: THREE.Group) {},
  path: [],
  playerStart: { x: 0, z: 0 },
};
