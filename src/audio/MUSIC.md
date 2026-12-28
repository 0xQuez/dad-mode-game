# Lobby music

The start-screen / menu loop is generated at runtime with the Web Audio API in `src/audio/music.ts`.

- No third-party recordings or samples are bundled.
- The chord loop, bass, hats, and plucks are original synthesis written for Dad Mode.
- License: original work, shipped with this repository under the same terms as the rest of the game.

iOS Safari blocks autoplay, so playback starts only after the first tap / click / key gesture. The Settings **Music** toggle mutes or restores the loop.
