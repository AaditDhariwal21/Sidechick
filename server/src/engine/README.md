# Rules engine

This folder will hold the pure rules engine.

Code in here has:

- No Express.
- No Socket.IO.
- No timers.
- No direct `Date.now()` or `Math.random()`.

Time and randomness are passed in, so tests are repeatable.
