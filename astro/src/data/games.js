// Every game on flwe.nl. /games/ shows the ones with `play`, the home page only links there.
// Each game lives in its own repo; preview.jpg comes from there too.
// `play` also fills the page about the game, /games/<name>/. min and max are numbers of players.
const github = (repo) => ({ "GitHub": `https://github.com/FWeynschenk/${repo}` });

export const games = [
  {
    title: "Decoy",
    href: "/decoy/",
    is3d: true,
    description: "Getaway game on a crook's tabletop. Drive five toy cars one after another in the same fifteen seconds, and every run you already drove happens again around you. Ram a roadblock with one car so the car with the money gets through. Early version with a whole week to play and one box of matches: every drive burns one. \n GitHub.",
    descriptionLinks: github("decoy"),
    icon: "🚗",
    play: {
      text: "Drive all five getaway cars yourself", image: "/decoy/preview.jpg", added: "2026-12-31", tags: ["Action"],
      min: 1, max: 1, players: "1", device: "Computer with keyboard, mouse or gamepad",
      seo: "Decoy: getaway game in five cars",
      about: [
        "One bank, one boat, fifteen seconds and five cars. The first car has the money and will not make it, because the police have blocked every way over the river. Then the clock goes back to zero. The first car drives again exactly like you drove it, and now you are in the second.",
        "Ram a roadblock and both cars are wrecks, but the road is open. Or let the police chase you instead. When the first car reaches the place where it was stopped and nobody stops it, it drives on to the boat. Then you get to see the film, with every car you drove in one chase.",
        "The town is a map on a crook's tabletop, with matchboxes, a coffee cup and a necktie for a river. Fewer cars leave more money, and money buys new drivers and tricks: a ramp for the next car, a pot of coffee under the police, a siren they all follow, or a firecracker rolled into a roadblock. One driver throws the money across the river, and somebody has to be there to catch it.",
        "This is an early version with a whole week to play: seven nights on seven tables, each with its own river. There is wine on a marble bar, spaghetti in an Italian kitchen and a feather boa in a casino. Most nights you pick one of two jobs. The police learn too. They put down drawing pins, send a helicopter, and on the last night, on the police chief's own desk, an inspector waits where the money was stopped last time. Every drive burns a match, and when the box is empty, the week is over. A setting makes the matches endless."
      ],
      controls: [["A D or arrow keys", "Steer"], ["Space", "Slide"], ["S", "Brake and reverse"], ["Mouse", "Point where to go, left button slides, right button brakes"], ["Gamepad", "Stick steers, A slides, B brakes"], ["E, X or the mouse wheel button", "Do the driver's trick"], ["Q E or LB RB", "Choose who drives"], ["R", "Drive the car once more"], ["Esc", "Pause and settings"]]
    }
  },
  {
    title: "Cut",
    href: "/cut/",
    description: "Action game on a stained glass lamp. You are a glass dragonfly that came loose, and everything your slash crosses splits along that line. Choose coloured glass with powers for your wings and light the lamp pane by pane. Early version with a whole night to play: four lamps, one for each season, and a last fight at dawn with the hand that puts out the lights. \n GitHub.",
    descriptionLinks: github("cut"),
    icon: "🪟",
    play: {
      text: "Slash through a stained glass lamp", image: "/cut/preview.jpg", added: "2026-12-31", tags: ["Action", "Mobile"],
      min: 1, max: 1, players: "1", device: "Computer, phone or tablet, with mouse, gamepad or touch",
      seo: "Cut: stained glass action game",
      about: [
        "The lamp is out. You are a glass dragonfly that came loose from the picture, and your slash is how you move. Everything it crosses falls apart along that line, and every kill lights more of the glass.",
        "After every wave three pieces of coloured glass float in front of you. Cut the one you want and it goes into a wing. Ruby makes what you cut burst into shards that cut too, cobalt leaves your cut hanging in the air, and some pieces make each other stronger. Your wings are also your lives, so a broken wing takes its power with it.",
        "This is an early version with a whole night to play: four lamps, one for each season, and a last fight at dawn. Between the lamps you choose one of two doors, so no two nights go the same way. You start outside a dark house in the rain, and every lamp you relight leaves a window lit for good. It plays with mouse and keyboard, a gamepad, or two thumbs on a phone, and gentle nights are there if it goes too fast. Spring is a pond, with a carp that lives behind the glass. Summer is a poppy field where the wind carries your cut or holds it back. Autumn is a wood full of threads that hold you, and whatever hangs from a thread falls when you cut it. Winter is a night where light gives you away to an owl. Then you are back at your own lamp, and the hand that put out all the others comes for the last light."
      ],
      controls: [["Hold the mouse button", "Aim, time almost stops"], ["Let go", "Cut"], ["W A S D", "Fly"], ["Gamepad", "Left stick flies, hold A or the right trigger to aim"], ["Touch", "Left thumb flies, right thumb aims, let go to cut"], ["M", "Sound on or off"], ["Esc", "Pause and see your glass"]]
    }
  },
  {
    title: "Hearsay",
    href: "/hearsay/",
    description: "Story puzzle in Amsterdam, 1655. Draw a sea you have never seen from what sailors tell you, and then they sail by what you drew. Nobody lies, but everybody is wrong in their own way. Includes seven chapters and three endings, in copper engraving and cut paper. \n GitHub.",
    descriptionLinks: github("hearsay"),
    icon: "🧭",
    play: {
      text: "Draw the sea from what sailors tell you", image: "/hearsay/preview.jpg", added: "2026-12-31", tags: ["Puzzle", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Hearsay: story puzzle about a mapmaker",
      about: [
        "Amsterdam, 1655. Pieter Vos drew the sea for forty years and has gone blind, so his daughter Maritge draws it instead. Sailors come in and tell her where the islands are. She draws the chart, and then they sail by it.",
        "Nobody lies, but everybody is wrong in their own way. The cook counts suppers, the surgeon keeps his compass next to his saws, and the navigator says the canoe stays still and the islands move. Find out how somebody is wrong, and you can use everything they say.",
        "Draw pencil lines and circles until the stories meet, and put the island there. A mistake can sink a ship. What comes home may be coloured in. There are seven chapters, and the last one leaves you a choice with three endings."
      ],
      controls: [["Drag from an island", "Draw a pencil line"], ["Dividers, then drag", "Draw a circle, from chapter five"], ["Drag a card", "Put an island on the chart"], ["Tap or click a line", "Rub it out"], ["Give them the chart", "Send the ship"], ["Ask Father", "Hint"]]
    }
  },
  {
    title: "Kopstoot",
    href: "/kopstoot/",
    is3d: true,
    description: "Drunken bar fight among friends. Three sided guard, real fighting styles and a body that falls over by itself, so watch out for the pavement. Includes a night of six fights, brawls with four trucker hats and online rooms for up to eight. \n GitHub.",
    descriptionLinks: github("kopstoot"),
    icon: "🍻",
    play: {
      text: "Drunken bar fight among friends", image: "/kopstoot/preview.jpg", added: "2026-12-29", tags: ["Action", "Multiplayer"],
      min: 1, max: 8, players: "1 to 8, alone or online", device: "Computer with keyboard and mouse",
      seo: "Kopstoot: drunken bar fight game",
      about: [
        "Everybody in the café is a friend, and everybody has had too much. Move your guard to one of three sides with the mouse, strike from the side they leave open and parry the heavy blows. Your hands wander, and you have to walk after your own head to stay upright.",
        "What you fall on matters more than who hit you. A rug is fine, pavement is not, and a kerb can kill. Catch the head of someone who goes down cold, or hug the one who sees stars. If somebody dies the evening is over, and their hat goes above the bar.",
        "Eight fighters under four trucker hats each have a real style, from boxing and savate to sumo, capoeira and drunken fist. Play one long night of six fights, a duel, a brawl or hat thieves, or open a room and give the code to your friends. The best moment of every fight ends up as a painting on the wall."
      ],
      controls: [["Mouse", "Flick up, left or right to guard"], ["Left and right click", "Quick and heavy blow"], ["W A S D", "Walk and keep your balance"], ["Space", "Dodge, or tuck your chin in a fall"], ["F", "Grab and throw, or hug"], ["Q", "Headbutt"], ["R", "Signature move"], ["E", "Catch a head, help up, drink, pick up"]]
    }
  },
  {
    title: "Simoom",
    href: "/simoom/",
    is3d: true,
    description: "Bubble Trouble in first person, on a desert planet. Split bouncing bubbles of spice gas with a harpoon line while every bounce calls the worm. Includes 24 levels in four regions with a boss each, six upgrades and endless waves. \n GitHub.",
    descriptionLinks: github("simoom"),
    icon: "🪱",
    play: {
      text: "Pop the bubbles before the worm comes", image: "/simoom/preview.jpg", added: "2026-12-29", tags: ["Action", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Simoom: first person bubble shooter",
      about: [
        "Bubbles of spice gas burst out of the sand and bounce around you. Your harpoon line splits each one in two, and the halves again, until nothing is left. The whole line pops bubbles, not just the tip.",
        "Every bounce drums on the sand, and drums call the worm. It bites a circle out of the ground and swallows bubbles whole. Stand on rock when it comes, or plant a thumper to choose where it strikes.",
        "There are 24 levels in four regions, each with a boss at the end. Spice pays for upgrades and fills the Sight, which slows the world and draws the path of every bubble. Endless waves open after the first region."
      ],
      controls: [["Left thumb or W A S D", "Walk"], ["Right thumb or mouse", "Look around"], ["Tap or click", "Shoot"], ["Eye button or E", "Sight"], ["Thumper button or Q", "Plant a thumper"], ["P", "Pause"]]
    }
  },
  {
    title: "Akhet",
    href: "/akhet/",
    is3d: true,
    description: "Desert puzzle game with real sand. Break clay seals so the sand drains out from under carved pillars, and bring the sun down to a falcon in the dark with the mirrors on top. Includes 72 tombs in nine chapters, with wax, ropes, sand stores, windowed pillars and rock crystal, plus hints and unlimited rewind. \n GitHub.",
    descriptionLinks: github("akhet"),
    icon: "🏜️",
    play: {
      text: "Let the sand out, bring the sun in", image: "/akhet/preview.jpg", added: "2026-12-28", tags: ["Puzzle", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Akhet: sand physics puzzle game",
      about: [
        "Carved pillars stand on sand, with mirrors on top. Break a clay seal and the sand runs out grain by grain, the pillar sinks, and the sunlight moves with it. Get the light to the stone falcon.",
        "Sand never goes back up, so the order matters. Strokes under each room show how far a pillar sinks when it fills. Wax melts where the light rests, ropes pull one pillar up as another goes down, and sand buries mirrors you still need.",
        "There are 72 tombs in nine chapters, and each one can be solved. Most chapters bring one new thing and then explore it: doors that a sinking pillar shuts, stores that fill a room before you do, pillars with a window, dry rope that burns, and crystal that splits the light for two falcons. Others only combine what you know. Rewind as often as you like, or ask for a hint: it knows the next move, and tells you when there is none left."
      ],
      controls: [["Tap or click a clay seal", "Break it"], ["Tap or click a mirror on a blue foot", "Turn it"], ["Z", "Rewind a move"], ["R", "Restart the tomb"], ["H", "Hint"], ["M", "Sound on or off"], ["N", "Next tomb, once solved"]]
    }
  },
  {
    title: "Wendingen",
    href: "/wendingen/",
    is3d: true,
    description: "Rhythm game made for phones held sideways. Face the door, strike on the beat and climb. Includes eight towers in five architecture styles, each style with its own print technique, plus bosses, an endless mode and a daily climb. \n GitHub.",
    descriptionLinks: github("wendingen"),
    icon: "🧱",
    play: {
      text: "Fight up eight towers on the beat", image: "/wendingen/preview.jpg", added: "2026-12-28", tags: ["Action", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Wendingen: rhythm game in eight towers",
      about: [
        "You stand inside a tower while enemies step out of its doors on the beat. Turn to face them, strike as they land, and climb.",
        "Every enemy asks for something else. Strike the twins twice, hold on to the bellringer, follow the skipper to the next door, and turn away from the iron owl.",
        "There are eight towers, each with its own music. The first four are Amsterdam School woodcuts that teach you the enemies. Then it speeds up through four more styles, ending in Hungarian embroidery. A master waits at the top of each. There is also an endless mode and a daily climb."
      ],
      controls: [["Drag with the left thumb", "Turn"], ["Right thumb", "Strike, or hold for the bellringer"], ["Mouse", "Point to turn, click to strike"], ["Arrows or W A S D", "Turn, two keys for a diagonal"], ["Space", "Strike"], ["Esc", "Pause"]]
    }
  },
  {
    title: "Piccione",
    href: "/piccione/",
    is3d: true,
    description: "3D launch game with real physics, made for phones. A gondolier whacks a fat pigeon through Venice, Murano, Florence and Rome. Bounce off parasols and opera singers, smash things, and buy upgrades and hats. Includes 32 levels and four bosses. \n GitHub.",
    descriptionLinks: github("piccione"),
    icon: "🐦",
    play: {
      text: "Whack a fat pigeon across Italy", image: "/piccione/preview.jpg", added: "2026-12-27", tags: ["Action", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Piccione: pigeon launch game",
      about: [
        "A gondolier tosses a lazy pigeon in the air and hits it with his oar. Time the hit, then steer onto parasols, let opera singers throw you on and skip across the water.",
        "There are 32 levels along one canal through Venice, Murano, Florence and Rome. Fly far, smash crates and vases, eat crumbs or land on a cake. Every region ends with a boss, and an endless canal opens behind it.",
        "Coins buy ten upgrades, from a heavier oar to espresso and a gang of pigeons. Nine hats each do something of their own."
      ],
      controls: [["Drag, let go", "Aim and toss"], ["Tap in the ring", "Hit"], ["Slide", "Steer"], ["Tap or flick up", "Flap"], ["Flick down", "Slam"], ["Tap the coffee pot", "Espresso"], ["Mouse", "Move to steer, click to flap, right click to slam"], ["Keyboard", "Arrows or WASD, space to hit and flap, E for espresso"]]
    }
  },
  {
    title: "Kusari",
    href: "/kusari/",
    is3d: true,
    description: "3D town builder with real physics, made for phones. Fit cut stones into an arch and it becomes a bridge. Gather goods, house people and grow a mosaic town across six islands, up to the temple. \n GitHub.",
    descriptionLinks: github("kusari"),
    icon: "⛩️",
    play: {
      text: "Build a mosaic town, fit stones into bridges", image: "/kusari/preview.jpg", added: "2026-12-27", tags: ["Strategy", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Kusari: town builder with real physics",
      about: [
        "Grow a town of Japanese houses with mosaic roofs across six islands. Gather wood, stone, clay, tea and glass, and place homes near the things people love.",
        "Every bridge is a puzzle. Fit the cut stones into the plan of its arch until it is full, then drop the scaffold. Each plan has exactly one answer, and later ones add lanterns to match and stones to turn.",
        "A path of 35 steps opens new buildings and bridges one by one, and ends with a temple."
      ],
      controls: [["Swipe over goods", "Bring them in"], ["Drag", "Move the view"], ["Pinch or scroll", "Zoom"], ["Tap a building", "Upgrade or move it"], ["Drag a stone", "Fit it into the arch"], ["Tap a stone", "Turn it, on later bridges"]]
    }
  },
  {
    title: "Black Banner",
    href: "/blackbanner/",
    is3d: true,
    description: "Qin dynasty battles with hundreds of soldiers. Command the army from above, or become any soldier or the general and fight in first person, on foot or on horseback. Play alone or online with up to eight players. Includes three historical battles. Keyboard and mouse. \n GitHub.",
    descriptionLinks: github("blackbanner"),
    icon: "🏇",
    play: {
      text: "Lead a Qin army or fight in it", image: "/blackbanner/preview.jpg", added: "2026-12-26", tags: ["Action", "Strategy", "Multiplayer"],
      min: 1, max: 8, players: "1 to 8, alone or online", device: "Computer with keyboard and mouse",
      seo: "Black Banner: Qin dynasty battle game",
      about: [
        "Command a Qin army of several hundred men from above. At any moment you can step into one of them, or into the general, and fight in first or third person, on foot or on horseback.",
        "There are three battles: Changping in 260 BC against Zhao, the Chu crossing in 223 BC, and North of the wall in 215 BC against the Xiongnu.",
        "Play alone or online with up to eight people, against each other or together against the computer. Friends can join while a battle is going on."
      ],
      controls: [["Click, drag", "Select units"], ["Right click", "March or attack"], ["Tab", "Become a soldier, or rise above the field"], ["W A S D, Shift", "Move, run or gallop"], ["Left mouse", "Attack, the mouse direction chooses the blow"], ["Right mouse", "Block"], ["Q, F, V", "Change weapon, mount, change view"], ["Space", "Slow time"]]
    }
  },
  {
    title: "Tektonika",
    href: "/tektonika/",
    is3d: true,
    description: "Lane brawler for two teams of up to three, drawn like a constructivist poster. Play online or against bots. Includes eight heroes, three maps and ten missions. Keyboard only. \n GitHub.",
    descriptionLinks: github("tektonika"),
    icon: "🏗️",
    play: {
      text: "Three against three lane brawler", image: "/tektonika/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer"],
      min: 1, max: 6, players: "1 to 6, online or against bots", device: "Computer with keyboard",
      seo: "Tektonika: 3v3 lane brawler",
      about: [
        "Lane brawler for two teams of up to three, drawn like a constructivist poster. Destroy the enemy core: units walk the lanes, turrets guard them, and money buys upgrades in your base.",
        "Choose from eight heroes, each with their own way of moving and attacking: Rivet, Kino, Molot, Needle, Radio, Crane, Avia and Kolba.",
        "Play online, against bots, or through ten missions. There are three maps."
      ],
      controls: [["A, D", "Move"], ["W or Space", "Jump"], ["S", "Drop down"], ["Arrow keys", "Attack in eight directions"], ["Q, E", "Abilities"], ["F", "Shop"], ["Hold B", "Return to base"], ["Hold Tab", "Scores"]]
    }
  },
  {
    title: "Fusebox",
    href: "/fusebox/",
    is3d: true,
    description: "3D cyberpunk bomb arena for 1 to 8 players. Play online, on one screen or against bots. Includes nine maps, five modes and a 20-level campaign. \n GitHub.",
    descriptionLinks: github("fusebox"),
    icon: "💣",
    play: {
      text: "Bomb arena for 1 to 8 players", image: "/fusebox/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer", "Mobile"],
      min: 1, max: 8, players: "1 to 8, online or on one screen", device: "Computer, phone or tablet, with keyboard, gamepad or touch",
      seo: "Fusebox: bomb arena game",
      about: [
        "Cyberpunk bomb arena. Drop bombs, blast through crates and be the last runner standing, online, on one screen or against bots.",
        "There are five modes: Last Standing, Squads, Heist, Uplink and Breach. The nine maps each have their own rule, such as conveyors, trains, ice, teleporters or falling cargo.",
        "The campaign has 20 levels in five districts with five bosses, for one to four players."
      ],
      controls: [["W A S D or arrow keys", "Move, player 1 or 2"], ["Space or Enter", "Bomb"], ["E or right Shift", "Ability"], ["Gamepad", "Stick to move, A for bomb, X for ability"], ["Touch", "Stick and buttons on screen"]]
    }
  },
  {
    title: "Brasswind",
    href: "/brasswind/",
    is3d: true,
    description: "3D steampunk airship battles between two teams. Fly solo against bots or online, alone or with a pilot and gunner on one ship. Includes a tutorial. \n GitHub.",
    descriptionLinks: github("brasswind"),
    icon: "🎈",
    play: {
      text: "Steampunk airship battles", image: "/brasswind/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer"],
      min: 1, players: "Alone or online", device: "Computer with keyboard and mouse",
      seo: "Brasswind: steampunk airship battles",
      about: [
        "Steampunk airship battles between two teams of two to six ships. Every ship has a pilot and a gunner: do both yourself, or share a ship with a friend.",
        "There are three modes. Hold the wells in Aether Wells, bring crates to your dock in Salvage Run, or destroy enemy ships in Skirmish. A match takes 5 to 15 minutes.",
        "Choose from four ships and eleven guns. The tutorial is a short solo flight that covers steering, guns, damage and repairs."
      ],
      controls: [["W, S", "Throttle"], ["A, D", "Steer"], ["Space, C", "Climb, descend"], ["Shift", "Boost"], ["Mouse", "Aim, fire and zoom"], ["R", "Reload"], ["Q", "Special"], ["1 to 5", "Send the deckhand to repair"]]
    }
  },
  {
    title: "Gnomefall",
    href: "/gnomefall/",
    is3d: true,
    description: "3D physics tower defence with a deck of cards. Draw a hand each wave and knock the gnomes off the road. Includes a campaign of 120 levels in ten biomes and a daily road with its own rule. \n GitHub.",
    descriptionLinks: github("gnomefall"),
    icon: "🍄",
    play: {
      text: "Knock gnomes off the road in 120 levels", image: "/gnomefall/preview.jpg", added: "2026-12-24", tags: ["Strategy", "Mobile"],
      min: 1, max: 1, players: "1", device: "Computer, phone or tablet",
      seo: "Gnomefall: tower defence deckbuilder",
      about: [
        "Tower defence with a deck of cards and real physics. Draw a hand each wave, place towers and traps, and cast spells while the gnomes march.",
        "Gnomes have no health. Knock them off the road before they reach the end.",
        "The campaign has 120 levels in ten biomes. There are also random runs, and a daily road with its own rule."
      ],
      controls: [["Drag a card", "Place a tower or trap"], ["Drag a spell", "Cast it on the gnomes during the wave"], ["Start wave", "Send in the gnomes"]]
    }
  },
  {
    title: "Smoosh Pit",
    href: "/smooshpit/",
    description: "Physics merge game made for phones. Drop wobbly jelly monsters into a beast and smoosh matching pairs into bigger ones. Travel a winding map through ten worlds, each with its own physics. Includes 100 levels with egg runs, rescues, races and boss fights, and an endless mode. \n GitHub.",
    descriptionLinks: github("smooshpit"),
    icon: "👾",
    play: {
      text: "Merge jelly monsters in 100 levels", image: "/smooshpit/preview.jpg", added: "2026-12-26", tags: ["Puzzle", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Smoosh Pit: jelly monster merge game",
      about: [
        "Drop wobbly jelly monsters into a beast's mouth. Two of the same size smoosh into a bigger one. Do not overfill the beast.",
        "Travel through 100 levels in ten worlds, each with its own physics: bouncy mushrooms, low gravity, portals, wind and more. An endless mode is included.",
        "Levels have different goals, such as rescues, egg runs, races against the clock and fights with pests."
      ],
      controls: [["Drag or move", "Aim"], ["Release or click", "Drop"], ["Left, right arrow", "Aim with the keyboard"], ["Space", "Drop with the keyboard"]]
    }
  },
  {
    title: "Platedle",
    href: "/platedle/",
    description: "Daily numberplate roll. Get one random plate a day from 35+ countries, discover hidden patterns, collect rarity badges and share your score.",
    icon: "🚗",
    play: {
      text: "One random numberplate a day", image: "/games/platedle.svg", added: "2026-06-12", tags: ["Puzzle", "Mobile"],
      min: 1, max: 1, players: "1", device: "Phone, tablet or computer",
      seo: "Platedle: daily numberplate game",
      share: "/games/platedle.jpg",
      about: [
        "Roll one random numberplate a day, from more than 35 countries, each with its real format and look.",
        "Every plate is searched for over 100 patterns, such as palindromes, primes and words. Every pattern found earns a badge, and rarer badges are worth more points.",
        "Your total shows how rare the plate is, from Trash to Mythic. Come back every day to keep your streak."
      ],
      controls: [["Roll today's plate", "One roll a day"], ["Share", "Copy your score"]]
    }
  },
  {
    title: "Hex",
    href: "/hex/",
    description: "Strategic connection board game on a hexagonal grid. Features a Monte Carlo Tree Search (MCTS) AI opponent with adjustable board sizes. \n GitHub.",
    descriptionLinks: github("hex"),
    icon: "⬡",
    play: {
      text: "Connect your sides against the computer", image: "/games/hex.svg", added: "2025-11-20", tags: ["Strategy", "Board"],
      min: 1, max: 1, players: "1, against the computer", device: "Computer, phone or tablet",
      seo: "Hex: board game against the computer",
      share: "/hex/preview.jpg",
      about: [
        "Hex is a classic strategy board game on a grid of hexagons. Red connects top to bottom, blue connects left to right. The first to connect their two sides wins, and a draw is impossible.",
        "Play against several computer opponents. Boards run from 7x7 to 19x19, and you choose who goes first."
      ],
      controls: [["Click or tap a hexagon", "Place a stone"], ["New Game", "Choose board, opponent and who starts"]]
    }
  },
  {
    title: "Connect4",
    href: "/connect4/",
    description: "Classic four-in-a-row strategy game. Includes an online lobby system to find matches and play against opponents in real-time. \n GitHub.",
    descriptionLinks: github("connect4"),
    icon: "🔴",
    play: {
      text: "Four in a row, online", image: "/games/connect4.svg", added: "2025-11-19", tags: ["Board", "Multiplayer"],
      min: 2, max: 2, players: "2, online", device: "Computer, phone or tablet",
      seo: "Connect4: four in a row online",
      share: "/connect4/preview.jpg",
      about: [
        "The classic game of four in a row, against another player online. Get four discs next to each other in a row, column or diagonal.",
        "Find Match pairs you with someone who is also looking. No account is needed, and you can ask for a rematch."
      ],
      controls: [["Find Match", "Look for an opponent"], ["Click or tap a column", "Drop a disc"]]
    }
  },
  {
    title: "Arcade Lobby",
    href: "/lobby/",
    description: "Trystero based lobby system for multiplayer games. Play Connect 4 and Hex against others or the computer. \n GitHub.",
    descriptionLinks: github("lobby"),
    icon: "🕹️",
    play: {
      text: "Connect 4 and Hex in one lobby", image: "/games/lobby.svg", added: "2025-11-20", tags: ["Board", "Multiplayer"],
      min: 1, players: "Alone or online", device: "Computer, phone or tablet",
      seo: "Arcade Lobby: Connect 4 and Hex online",
      share: "/lobby/preview.jpg",
      about: [
        "One lobby for several board games. Play Connect 4 or Hex against another player, or practise against the computer.",
        "Queue for more than one game at the same time. The lobby matches you with the first player it finds."
      ],
      controls: [["Click a game mode", "Join its queue"], ["Name", "Choose the name others see"]]
    }
  },
  {
    title: "Ghoul School Games",
    href: "https://www.ghoulschool.games/",
    description: "",
    icon: "👻"
  }
];

const site = "https://flwe.nl";

// Structured data for search engines, https://schema.org/VideoGame
export const gameData = (g) => ({
  "@context": "https://schema.org",
  "@type": ["VideoGame", "WebApplication"],
  name: g.title,
  url: site + g.href,
  image: site + (g.play.share ?? g.play.image),
  description: g.play.about[0],
  genre: g.play.tags.filter((t) => t !== "Multiplayer" && t !== "Mobile"),
  playMode: [g.play.min === 1 && "SinglePlayer", g.play.tags.includes("Multiplayer") && "MultiPlayer"].filter(Boolean),
  ...(g.play.max && { numberOfPlayers: { "@type": "QuantitativeValue", minValue: g.play.min, maxValue: g.play.max } }),
  gamePlatform: "Web browser",
  applicationCategory: "Game",
  operatingSystem: "Any",
  datePublished: g.play.added,
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: 0, priceCurrency: "EUR" },
  author: { "@type": "Person", name: "Ferdinand Weynschenk", url: site + "/" }
});
