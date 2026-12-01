// Emberwild tuning: one table for every number the world runs on.
export const CONFIG = {
  worldTiles: 46,          // island is 46x46 tiles
  tileSize: 40,            // px per tile in world space
  dayLengthSec: 150,       // full day+night cycle
  nightShare: 0.42,        // fraction of the cycle that is night
  playerSpeed: 170,        // px per second
  hungerDrainPerSec: 0.55, // hunger points lost per second
  starveDamagePerSec: 1.6, // health lost per second at zero hunger
  gatherRange: 46,         // px reach for gathering and building
  wolfSpeed: 118,          // px per second
  wolfDamage: 9,           // health per bite
  wolfBiteCooldownSec: 0.9,
  campfireSafeRadius: 150, // wolves will not cross this ring around a lit fire
  torchSafeRadius: 95,
  berryHunger: 26,         // hunger restored by one berry meal
  cookedHunger: 48,        // hunger restored by a fire-cooked meal
  bandageHeal: 30,         // health restored by one bandage
  axeGatherBoost: 1.8,     // gather speed multiplier with the stone axe
  rainChancePerCycle: 0.35,
};
