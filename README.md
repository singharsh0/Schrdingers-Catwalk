# Schrödinger's Catwalk

A quantum physics-inspired platformer game where you control a cat navigating through two parallel realities simultaneously.


## Game Concept

In Schrödinger's Catwalk, you play as a quantum cat existing in two states simultaneously. The game screen is split into two mirrored realities, and you must navigate through platforms, avoid hazards, and collect items in both realities at once. The game incorporates quantum mechanics concepts like uncertainty and superposition into its gameplay mechanics.

## How to Play

### Controls
- **Left/Right Arrows or A/D**: Move the cat left or right
- **Space, W, or Up Arrow**: Jump
- **P**: Pause/Resume the game
- **Konami Code (↑↑↓↓←→←→BA)**: Toggle Observer Mode

### Game Elements
- **Platforms**: Stand on these to avoid falling
- **Fish**: Collect for health (82% chance) or lose health (18% chance)
- **Stars**: Collect for points and to increase your combo multiplier
- **Clocks**: Extend your combo timer
- **Spikes/Ghosts/Lasers**: Hazards that damage your health
- **NPCs (Humans/Scientists/Dogs)**: Can either help or harm you

### Game Mechanics
- **Quantum Uncertainty**: Sometimes jump commands will make you fall instead
- **Combo System**: Collect stars to increase your score multiplier
- **Two Realities**: Your actions are mirrored across both sides of the screen
- **Procedural Generation**: Levels are randomly generated based on a seed

## Installation

No installation required! Simply open the `index.html` file in any modern web browser.

## Technical Details

### Variables

#### Global State Object (`state`)
- `running`: Boolean indicating if the game is running
- `time`: Total elapsed game time
- `dt`: Delta time for frame calculation
- `acc`: Accumulator for fixed timestep
- `fixed`: Fixed timestep value (1/60 for 60 FPS)
- `speed`: Game scroll speed
- `gravity`: Gravity strength
- `health`: Player health (0-120)
- `score`: Player score
- `seed`: Seed for random number generation
- `rng`: Random number generator function
- `diff`: Difficulty level (0-3)
- `motion`: Motion effects setting
- `muted`: Audio muted state
- `observer`: Observer mode (cheat code enabled)
- `distance`: Distance traveled
- `multiplier`: Score multiplier
- `combo`: Current combo count
- `comboTime`: Time remaining for combo

#### Input Object (`input`)
- `left`: Boolean for left movement
- `right`: Boolean for right movement
- `jump`: Boolean for jump action
- `jumpBuffered`: Boolean for buffered jump input
- `any`: Boolean indicating any input is active

### Key Functions

#### Core Functions
- `preloadAudio()`: Preloads all audio files
- `playSound(sound, volume)`: Plays a sound effect
- `makeRNG(seed)`: Creates a seeded random number generator
- `clamp(n, a, b)`: Constrains a number between min and max values
- `lerp(a, b, t)`: Linear interpolation between two values

#### Game Functions
- `reset(seed)`: Resets the game to initial state
- `step(dt)`: Updates game state
- `render()`: Renders the game to the canvas
- `frame(t)`: Main game loop function

#### UI Functions
- `score(n)`: Adds to player score
- `changeHealth(n)`: Changes player health
- `toast(msg, bad)`: Shows a message toast
- `glitch()`: Shows a glitch effect
- `uiLie()`: Temporarily shows a false score

#### Class Methods
- `Cat.step(dt)`: Updates cat state
- `Cat.tryJump()`: Attempts to make the cat jump
- `Cat.draw(ctx, side)`: Draws the cat on the canvas
- `Level.spawnChunk()`: Generates a new chunk of platforms and objects
- `Level.step(dt)`: Updates level state
- `Level.collideCat(cat)`: Handles collisions between cat and level objects
- `Level.draw(ctx)`: Draws the level on the canvas

### Classes

#### Cat
Represents the player character with properties for position, velocity, and animation states.

#### Rect
Represents rectangular objects like platforms, hazards, and pickups with position, size, and type properties.

#### Level
Manages the game level including platforms, hazards, pickups, and NPCs.

## Browser Compatibility

This game works in all modern browsers that support:
- HTML5 Canvas
- ES6 JavaScript features
- Web Audio API

## Audio Credits

Game uses audio from JukeHost.co.uk:
- Jump sound
- Hurt sound
- Death sound
- Collect sound
- Meow sound

## Quantum Physics Inspiration

The game is inspired by Schrödinger's thought experiment, where a cat in a box is simultaneously alive and dead until observed. This concept is represented through:
- Two parallel realities (left and right sides)
- Quantum uncertainty in jump mechanics
- Random events that change gameplay

## Settings

The game includes several customizable settings:
- **Difficulty**: Affects game speed, gravity, and hazard frequency
- **Motion**: Reduces motion effects for accessibility
- **Key Bindings**: Customizable controls for jump and movement

## Observer Mode

Enter the Konami code (↑↑↓↓←→←→BA) to toggle Observer Mode, which displays the probability of quantum events.

## File Structure
schrodingers-catwalk/

── index.html # Main game file

── README.md # This file
