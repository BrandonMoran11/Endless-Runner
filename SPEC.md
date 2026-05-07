# Neon Dash - Game Specification

## Project Overview
- **Name**: Neon Dash
- **Type**: One-button arcade runner game
- **Core**: Player controls a glowing square that dashes to avoid incoming obstacles
- **Target**: Casual gamers looking for quick, addictive gameplay

## Visual & Rendering Specification

### Scene Setup
- Canvas-based 2D rendering at 60fps target
- Fixed aspect ratio: 800x400 game area centered on screen
- Dark background with subtle animated grid lines

### Color Palette (Neon Theme)
- Background: #0a0a0f (deep dark blue-black)
- Player: #00ffff (cyan glow)
- Obstacles: #ff0066 (hot pink)
- Ground/Platform: #1a1a2e with #00ffff edge glow
- Particles: Mix of #00ffff, #ff00ff, #ffff00
- UI Text: #ffffff with cyan glow effects
- Score: #00ffff

### Visual Effects
- Player has pulsing glow effect (box-shadow animation)
- Obstacles have trailing glow
- Screen shake on collision (8px amplitude, 300ms duration)
- Particle explosion on death (20 particles)
- Score milestone particles burst (+100 points)
- Scanline overlay for retro feel

### Typography
- Main font: 'Orbitron' (Google Font) - futuristic display
- Fallback: monospace

## Gameplay Specification

### Mechanics
- **Control**: Single button (Spacebar, Click, or Touch)
- **Action**: Player dashes forward quickly (0.15s duration)
- **Movement**: Automatic forward scrolling, player jumps/dashes to avoid
- **Collision**: Hitbox slightly smaller than visual (forgiving)
- **Scoring**: +1 point per obstacle passed, +100 milestone bonus

### Difficulty Progression
- Speed increases every 500 points (max at 3000)
- Obstacle gap decreases slightly over time
- Pattern variety increases with score

### Obstacle Types
1. **Ground spikes**: Jump over (upward dash)
2. **Ceiling spikes**: Don't jump (stay low)
3. **Double**: Must time jump correctly between both

## Interaction Specification

### Controls
- **Space**: Dash/jump
- **Click/Touch**: Same as space
- **M key**: Toggle sound
- **Any key on title**: Start game
- **Any key on death**: Restart

### Game States
1. **Title**: Show logo + "Press any key to start"
2. **Instructions**: Brief 3-second countdown with tip
3. **Playing**: Active gameplay
4. **Game Over**: Show score, best score, "Press to restart"

### Audio (Web Audio API)
- Jump sound: Short sine wave beep (ascending)
- Score milestone: Bright chord stab
- Death sound: Low rumble + noise burst
- Background: Subtle synth drone (toggleable)

## UI Elements

### Title Screen
- Large "NEON DASH" with glow animation
- Best score displayed
- Sound toggle icon
- "Press any key" prompt

### HUD (During Play)
- Current score (top-left, large)
- Sound toggle (top-right corner)

### Game Over Screen
- "GAME OVER" in red
- Final score
- "BEST: X" (if new record, flash effect)
- Restart prompt

## Technical Specification

### Files
- index.html
- style.css
- game.js
- package.json

### LocalStorage
- Key: 'neonDash_bestScore'
- Store highest score achieved

### Performance Targets
- 60fps on modern browsers
- Smooth animations
- No frame drops during particle bursts

## Acceptance Criteria

1. ✓ Game loads and shows title screen
2. ✓ Pressing space/clicking starts gameplay
3. ✓ Player can dash to avoid obstacles
4. ✓ Collision detection works fairly (not too punishing)
5. ✓ Score increments when passing obstacles
6. ✓ Best score saves to localStorage
7. ✓ Difficulty increases over time
8. ✓ Screen shake on death
9. ✓ Particle effects feel satisfying
10. ✓ Sound toggle works
11. ✓ Restart flow is smooth
12. ✓ Visually polished neon aesthetic