# Open Day Games

Party games for a room: one big screen, everyone plays on their phone.

| Page | Who opens it |
|---|---|
| `screen.html` | The laptop connected to the big screen. It runs the game. |
| `index.html` | Players, by scanning the QR code. |
| `host.html` | The host's phone, by scanning the code behind the **Remote** button. |

## Edit the questions
Everything is in `questions.js`, including how many questions and seconds each round has.

## Database rules
Paste `database.rules.json` into Firebase > Realtime Database > Rules, then Publish.
The rules stop accepting writes after 10 January 2027. To reuse the game later, change `1799539200000` to a later time in milliseconds.

There is no player login, so a determined guest with browser tools could cheat. It is built for fun, not for prizes of value.

## Controls on the big screen
Space or right arrow: next. Click a name in the lobby to remove that player.
