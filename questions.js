// EDIT ME: every question in the game lives in this file.
// Each game picks a random selection, so extra questions make replays fresh.

// How many questions each round uses, and seconds per question.
const ROUNDS = {
  trivia: { count: 7, secs: 15 },
  tf:     { count: 8, secs: 8 },
  emoji:  { count: 6, secs: 18 },
  guess:  { count: 4, secs: 20 },
  tap:    { count: 1, secs: 10 },
  vote:   { count: 5, secs: 20 }
};

// Speed Trivia: the FIRST answer is the correct one. The game shuffles them.
const TRIVIA = [
  ["Which animal does cube-shaped poop?", "Wombat", "Koala", "Penguin", "Llama"],
  ["What is the most stolen food in the world?", "Cheese", "Chocolate", "Coffee", "Steak"],
  ["What did Nintendo sell when it started in 1889?", "Playing cards", "Kitchen knives", "Umbrellas", "Kites"],
  ["Which country has the most pyramids?", "Sudan", "Egypt", "Mexico", "Peru"],
  ["What did Netflix do when it launched?", "Mail out DVDs", "Sell popcorn", "Review movies", "Rent TVs"],
  ["Which team beat Argentina at the 2022 World Cup?", "Saudi Arabia", "France", "Mexico", "Croatia"],
  ["What was the first ever YouTube video about?", "A trip to the zoo", "A cat on a piano", "A birthday party", "A skateboard fail"],
  ["Which of these is technically a berry?", "Banana", "Strawberry", "Raspberry", "Blackberry"],
  ["What is Scotland's national animal?", "Unicorn", "Highland cow", "Red deer", "Golden eagle"],
  ["What is the coffee shop in Friends called?", "Central Perk", "Monk's Cafe", "Cafe Nervosa", "The Daily Grind"],
  ["Which planet has a day longer than its year?", "Venus", "Mars", "Jupiter", "Neptune"],
  ["Which sport has been played on the Moon?", "Golf", "Frisbee", "Football", "Tennis"],
  ["What do you call a group of flamingos?", "A flamboyance", "A gossip", "A blush", "A parade"],
  ["Which letter appears in no US state name?", "Q", "Z", "X", "J"],
  ["How many hearts does an octopus have?", "Three", "One", "Two", "Eight"],
  ["What is Sonic the Hedgehog's favourite food?", "Chili dogs", "Pizza", "Donuts", "Burgers"],
  ["How long is the world's shortest scheduled flight?", "About 2 minutes", "About 12 minutes", "About 20 minutes", "About 30 minutes"],
  ["Croissants descend from a pastry made in which country?", "Austria", "France", "Italy", "Belgium"],
  ["What is the capital of Australia?", "Canberra", "Sydney", "Melbourne", "Perth"],
  ["Which game came on almost every old Nokia phone?", "Snake", "Tetris", "Pac-Man", "Pong"],
  ["Who directed both Titanic and Avatar?", "James Cameron", "Steven Spielberg", "Christopher Nolan", "Ridley Scott"]
];

// True or False Blitz
const TRUEFALSE = [
  ["Sharks existed before trees.", true],
  ["Goldfish have a three second memory.", false],
  ["Bananas are slightly radioactive.", true],
  ["You can see the Great Wall of China from the Moon with your bare eyes.", false],
  ["Cleopatra lived closer in time to the iPhone than to the building of the Great Pyramid.", true],
  ["Lightning never strikes the same place twice.", false],
  ["Oxford University is older than the Aztec Empire.", true],
  ["Bats are blind.", false],
  ["Octopuses have blue blood.", true],
  ["The word sushi means raw fish.", false],
  ["The Eiffel Tower gets taller in summer.", true],
  ["Swallowed chewing gum stays in your stomach for seven years.", false],
  ["Ketchup was once sold as medicine.", true],
  ["Camels store water in their humps.", false],
  ["Australia is wider than the Moon.", true],
  ["Bulls get angry because they see the colour red.", false],
  ["The dot on top of the letter i has a name: a tittle.", true],
  ["Humans only use 10 percent of their brains.", false],
  ["A sloth can hold its breath longer than a dolphin.", true]
];

// Emoji Puzzle: hint, emojis (one per item), then correct answer FIRST.
const EMOJI = [
  ["Movie", ["🚢", "🧊", "🎻", "💔"], "Titanic", "Frozen", "Cast Away", "Life of Pi"],
  ["Movie", ["🧙‍♂️", "💍", "🌋"], "The Lord of the Rings", "Harry Potter", "The Hobbit", "Aladdin"],
  ["Movie", ["👴", "🏠", "🎈", "☁️"], "Up", "Home Alone", "Inside Out", "Paddington"],
  ["Movie", ["🐀", "👨‍🍳", "🍲"], "Ratatouille", "Stuart Little", "Zootopia", "The Menu"],
  ["Movie", ["👦", "🏠", "🎄", "😱"], "Home Alone", "Elf", "The Grinch", "Jumanji"],
  ["Movie", ["😴", "🌀", "🏙️", "🧠"], "Inception", "The Matrix", "Interstellar", "Tenet"],
  ["Movie", ["🦖", "🏝️", "🚙", "🏃"], "Jurassic Park", "King Kong", "Godzilla", "Ice Age"],
  ["Movie", ["🐼", "🥋", "🍜"], "Kung Fu Panda", "Karate Kid", "Mulan", "Turning Red"],
  ["Movie", ["🍫", "🏭", "🎩", "🎫"], "Charlie and the Chocolate Factory", "Matilda", "The Greatest Showman", "Mary Poppins"],
  ["Place", ["🛶", "🎭", "🍕", "🌊"], "Venice", "Naples", "Amsterdam", "Athens"],
  ["Place", ["🌉", "🌁", "💻", "🚋"], "San Francisco", "Istanbul", "London", "Lisbon"],
  ["Place", ["🍟", "🧇", "🍫"], "Belgium", "Switzerland", "Austria", "Canada"],
  ["Place", ["🦘", "🎭", "🌊", "🏄"], "Sydney", "Hawaii", "Cape Town", "Bali"],
  ["Phrase", ["🌧️", "🐱", "🐶"], "It's raining cats and dogs", "Fighting like cats and dogs", "Every cloud has a silver lining", "Let the cat out of the bag"],
  ["Phrase", ["🐘", "🚪", "🤫"], "The elephant in the room", "Curiosity killed the cat", "Hold your horses", "Close the door"],
  ["Phrase", ["🥚", "🥚", "🧺", "1️⃣"], "All your eggs in one basket", "Walking on eggshells", "Chicken or the egg", "A bad egg"]
];

// Closest Guess: question, answer, lowest, highest, unit
const GUESS = [
  ["What is the record for most shirts worn at once by one person?", 260, 10, 500, "shirts"],
  ["The longest hiccup attack ever lasted how many years?", 68, 0, 100, "years"],
  ["How tall was the tallest man ever recorded?", 272, 200, 350, "cm"],
  ["How tall is the Burj Khalifa?", 828, 300, 1500, "m"],
  ["How many keys are on a standard piano?", 88, 20, 200, "keys"],
  ["How many bones are in the adult human body?", 206, 50, 500, "bones"],
  ["In which year was the first text message sent?", 1992, 1960, 2010, ""],
  ["How many countries are members of the United Nations?", 193, 50, 300, "countries"],
  ["How many squares of ALL sizes are on a chessboard?", 204, 64, 400, "squares"]
];

// Most Likely To
const VOTE = [
  "reply to your message three days later",
  "say \"5 minutes away\" while still in bed",
  "send a seven minute voice note",
  "order dessert right after announcing a diet",
  "get lost with Google Maps open",
  "survive a zombie apocalypse",
  "become famous by accident",
  "have 10,000 unread emails",
  "fall asleep in the cinema",
  "cry at a cartoon",
  "talk to a cat like it is a colleague",
  "win a game show",
  "arrive late, holding a fresh coffee",
  "carry their own hot sauce",
  "laugh at their own joke before finishing it"
];
