// Every game on flwe.nl. The home page shows all of them, /games/ shows the ones with `play`.
// Each game lives in its own repo; preview.jpg comes from there too.
const github = (repo) => ({ "GitHub": `https://github.com/FWeynschenk/${repo}` });

export const games = [
  {
    title: "Black Banner",
    href: "/blackbanner/",
    is3d: true,
    description: "Qin dynasty battles with hundreds of soldiers. Command the army from above, or become any soldier or the general and fight in first person, on foot or on horseback. Play alone or online with up to eight players. Includes three historical battles. Keyboard and mouse. \n GitHub.",
    descriptionLinks: github("blackbanner"),
    icon: "🏇",
    play: { text: "Lead a Qin army or fight in it", image: "/blackbanner/preview.jpg", added: "2026-12-26", tags: ["Action", "Strategy", "Multiplayer"] }
  },
  {
    title: "Tektonika",
    href: "/tektonika/",
    is3d: true,
    description: "Lane brawler for two teams of up to three, drawn like a constructivist poster. Play online or against bots. Includes eight heroes, three maps and ten missions. Keyboard only. \n GitHub.",
    descriptionLinks: github("tektonika"),
    icon: "🏗️",
    play: { text: "Three against three lane brawler", image: "/tektonika/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer"] }
  },
  {
    title: "Fusebox",
    href: "/fusebox/",
    is3d: true,
    description: "3D cyberpunk bomb arena for 1 to 8 players. Play online, on one screen or against bots. Includes nine maps, five modes and a 20-level campaign. \n GitHub.",
    descriptionLinks: github("fusebox"),
    icon: "💣",
    play: { text: "Bomb arena for 1 to 8 players", image: "/fusebox/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer", "Mobile"] }
  },
  {
    title: "Brasswind",
    href: "/brasswind/",
    is3d: true,
    description: "3D steampunk airship battles between two teams. Fly solo against bots or online, alone or with a pilot and gunner on one ship. Includes a tutorial. \n GitHub.",
    descriptionLinks: github("brasswind"),
    icon: "🎈",
    play: { text: "Steampunk airship battles", image: "/brasswind/preview.jpg", added: "2026-12-24", tags: ["Action", "Multiplayer"] }
  },
  {
    title: "Gnomefall",
    href: "/gnomefall/",
    is3d: true,
    description: "3D physics tower defence with a deck of cards. Draw a hand each wave and knock the gnomes off the road. Includes a campaign of 120 levels in ten biomes and a daily road with its own rule. \n GitHub.",
    descriptionLinks: github("gnomefall"),
    icon: "🍄",
    play: { text: "Knock gnomes off the road in 120 levels", image: "/gnomefall/preview.jpg", added: "2026-12-24", tags: ["Strategy", "Mobile"] }
  },
  {
    title: "Smoosh Pit",
    href: "/smooshpit/",
    description: "Physics merge game made for phones. Drop wobbly jelly monsters into a beast and smoosh matching pairs into bigger ones. Travel a winding map through ten worlds, each with its own physics. Includes 100 levels with egg runs, rescues, races and boss fights, and an endless mode. \n GitHub.",
    descriptionLinks: github("smooshpit"),
    icon: "👾",
    play: { text: "Merge jelly monsters in 100 levels", image: "/smooshpit/preview.jpg", added: "2026-12-26", tags: ["Puzzle", "Mobile"] }
  },
  {
    title: "Platedle",
    href: "/platedle/",
    description: "Daily numberplate roll. Get one random plate a day from 35+ countries, discover hidden patterns, collect rarity badges and share your score.",
    icon: "🚗",
    play: { text: "One random numberplate a day", image: "/games/platedle.svg", added: "2026-06-12", tags: ["Puzzle", "Mobile"] }
  },
  {
    title: "Hex",
    href: "/hex/",
    description: "Strategic connection board game on a hexagonal grid. Features a Monte Carlo Tree Search (MCTS) AI opponent with adjustable board sizes. \n GitHub.",
    descriptionLinks: github("hex"),
    icon: "⬡",
    play: { text: "Connect your sides against the computer", image: "/games/hex.svg", added: "2025-11-20", tags: ["Strategy", "Board"] }
  },
  {
    title: "Connect4",
    href: "/connect4/",
    description: "Classic four-in-a-row strategy game. Includes an online lobby system to find matches and play against opponents in real-time. \n GitHub.",
    descriptionLinks: github("connect4"),
    icon: "🔴",
    play: { text: "Four in a row, online", image: "/games/connect4.svg", added: "2025-11-19", tags: ["Board", "Multiplayer"] }
  },
  {
    title: "Arcade Lobby",
    href: "/lobby/",
    description: "Trystero based lobby system for multiplayer games. Features a chatroom and multiplayer Connect 4 implementation. \n GitHub.",
    descriptionLinks: github("lobby"),
    icon: "🕹️",
    play: { text: "Board games with a chatroom", image: "/games/lobby.svg", added: "2025-11-20", tags: ["Board", "Multiplayer"] }
  },
  {
    title: "Ghoul School Games",
    href: "https://www.ghoulschool.games/",
    description: "",
    icon: "👻"
  }
];
