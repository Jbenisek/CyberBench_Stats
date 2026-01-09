# Changelog

All notable changes to CyberBench Stats will be documented in this file.

## [1.0.3] - 2026-01-08

### Fixed
- Fixed unlocked count showing wrong value (was using stale counter instead of actual unlocked achievements)
- UI now counts directly from unlocked achievements object instead of relying on totalUnlocked counter

---

## [1.0.2] - 2026-01-08

### Fixed
- Removed duplicate "CyberBench Stats" menu entry in Help > About Plugins
- Fixed achievement counter showing incorrect total (105 instead of 100)
- Fixed achievement unlocked count mismatch on data load
- Reduced Tool Usage achievements from 15 to 10 to reach correct 100 total

### Removed
- 5 Tool Usage achievements (seam_ripper, eraser_expert, copy_brush_user, gradient_maker, vertex_snapper)

---

## [1.0.1] - 2026-01-08

### Added
- About dialog in Help > About Plugins menu (matching other Cyber plugins pattern)

### Fixed
- Missing menu entry for plugin info

---

## [1.0.0] - 2026-01-08

### Added
- Initial release
- Statistics tracking system
  - Time tracking (total, modeling, texturing, animating, by format)
  - Element counting (cubes, meshes, groups, textures, animations, keyframes, locators)
  - Tool usage tracking for all Blockbench tools
  - Format usage tracking
  - Session count and longest session tracking
- 100 achievements across 11 categories
  - Getting Started (10)
  - Cube Mastery (10)
  - Time Invested (10)
  - Tool Usage (10)
  - Minecraft Bedrock (10)
  - Minecraft Java (10)
  - Hytale (10)
  - Animation (10)
  - Texturing (10)
  - Generic (5)
  - Secret/Hidden (5)
- Achievement tier system (Bronze, Silver, Gold, Platinum)
- Sound effects for achievement unlocks
- Stats Panel with 3 tabs
  - Stats tab with time, elements, and sessions
  - Achievements tab with category grid
  - Activity tab with GitHub-style contribution graph
- Toast notifications on achievement unlock
- Achievement detail dialogs
- Export stats to JSON backup file
- Import stats from backup file
- Reset all stats option
- Idle detection (5-minute threshold)
- Auto-save with debouncing
- Performance optimizations (throttled checks, lazy loading)
