# CyberBench Stats

**Track your Blockbench journey with statistics and achievements!**

A Blockbench plugin that gamifies your modeling experience by tracking usage stats and unlocking achievements as you work.

Created by **CyberAxe** ([OutLandishlyCrafted](https://www.OutLandishlyCrafted.com))

---

## Features

- **Statistics Tracking**
  - Time spent (total, modeling, texturing, animating)
  - Elements created (cubes, meshes, groups, textures, animations, keyframes)
  - Tool usage counts
  - Format-specific tracking (Bedrock, Java, Hytale, etc.)

- **100 Achievements** across 11 categories
  - Getting Started, Cube Mastery, Time Invested
  - Tool Usage, Minecraft Bedrock, Minecraft Java
  - Hytale, Animation, Texturing, Generic, Secret

- **GitHub-style Activity Graph**
  - 52-week calendar view
  - Daily activity tracking
  - Visual intensity levels

- **Achievement Tiers** with unique sounds
  - Bronze, Silver, Gold, Platinum

- **Data Management**
  - Export stats to JSON backup
  - Import from backup file
  - Reset all stats option

---

## Installation

### From File
1. Download `cyber_stats.js`
2. In Blockbench: **File > Plugins > Load Plugin from File**
3. Select the downloaded file

### Development
1. Clone/copy the `cyber-stats` folder
2. In Blockbench: **File > Plugins > Load Plugin from File**
3. Navigate to `cyber-stats/cyber_stats.js`

---

## Usage

1. Plugin automatically tracks your activity once loaded
2. Open the Stats panel: **Help > About Plugins > CyberBench Stats**
3. Browse three tabs:
   - **Stats** - Time, elements, sessions
   - **Achievements** - 100 achievements in grid view
   - **Activity** - GitHub-style contribution calendar
4. Achievements unlock automatically with toast notifications

---

## Achievement Categories

| Category | Count | Examples |
|----------|-------|----------|
| Getting Started | 10 | First cube, First animation |
| Cube Mastery | 10 | 100/500/1000/5000 cubes |
| Time Invested | 10 | 1h/10h/50h/100h total |
| Tool Usage | 15 | Knife Wielder, Color Thief |
| Minecraft Bedrock | 10 | Bedrock Master, Block Builder |
| Minecraft Java | 10 | Java Master, OptiFine Enthusiast |
| Hytale | 10 | Creature Creator, Hytale Legend |
| Animation | 10 | Keyframe Master, Timeline Warrior |
| Texturing | 10 | Texture Master, Paint Mode Expert |
| Generic | 5 | Format Explorer, Multi-Format Master |
| Secret | 5 | Hidden achievements to discover! |

---

## Requirements

- Blockbench 4.0.0 or higher
- Desktop and Web versions supported

---

## File Structure

```
cyber-stats/
├── cyber_stats.js   # Main plugin
├── about.md         # In-app documentation
├── README.md        # This file (GitHub)
└── CHANGELOG.md     # Version history
```

---

## Technical Details

- **Idle Detection**: 5-minute threshold prevents tracking inactive time
- **Auto-save**: Debounced saves every 5 seconds
- **Achievement Checking**: Throttled to once per second
- **Data Storage**: localStorage with versioned schema

---

## Support

- Website: [www.OutLandishlyCrafted.com](https://www.OutLandishlyCrafted.com)
- Email: CyberAxe@OutLandishlyCrafted.com
- Issues: Report bugs via the website contact form

---

## License

MIT License - Free to use, modify, and distribute.
