interface DeviceNameOptions {
  /** Style of names to generate */
  style?: "tech" | "nature" | "space" | "food" | "mythical" | "random";
  /** Maximum length of each word */
  maxWordLength?: number;
  /** Use title case (default: true) */
  titleCase?: boolean;
}

/**
 * Generates a memorable two-word name for a file-sharing device
 * @param options - Configuration options for name generation
 * @returns Two-word device name (e.g., "Nebula Fox", "Quantum Waffle")
 */
function generateDeviceName(options: DeviceNameOptions = {}): string {
  const { style = "random", maxWordLength = 12, titleCase = true } = options;

  // Word banks by category
  const wordBanks: Record<string, string[]> = {
    tech: [
      "quantum",
      "digital",
      "cyber",
      "nano",
      "proto",
      "hyper",
      "mega",
      "giga",
      "pixel",
      "vector",
      "binary",
      "circuit",
      "laser",
      "prism",
      "flux",
      "volt",
      "cipher",
      "kernel",
      "matrix",
      "spark",
      "logic",
      "cache",
      "router",
      "server",
    ],
    nature: [
      "river",
      "mountain",
      "forest",
      "ocean",
      "storm",
      "thunder",
      "lightning",
      "breeze",
      "canyon",
      "delta",
      "summit",
      "valley",
      "ridge",
      "coral",
      "ember",
      "frost",
      "glacier",
      "meadow",
      "cliff",
      "dune",
      "lagoon",
    ],
    space: [
      "nebula",
      "cosmos",
      "stellar",
      "lunar",
      "solar",
      "astro",
      "comet",
      "pulsar",
      "quasar",
      "orbit",
      "zenith",
      "eclipse",
      "nova",
      "galaxy",
      "meteor",
      "void",
      "aurora",
      "celestial",
      "gravity",
      "photon",
    ],
    food: [
      "waffle",
      "mango",
      "pepper",
      "ginger",
      "basil",
      "cocoa",
      "vanilla",
      "caramel",
      "pecan",
      "almond",
      "hazelnut",
      "papaya",
      "kiwi",
      "plum",
      "fig",
      "date",
      "sage",
      "thyme",
      "nutmeg",
      "clove",
      "wasabi",
    ],
    mythical: [
      "phoenix",
      "dragon",
      "griffin",
      "unicorn",
      "sphinx",
      "hydra",
      "pegasus",
      "chimera",
      "kraken",
      "cerberus",
      "medusa",
      "minotaur",
      "valkyrie",
      "titan",
      "djinn",
      "golem",
      "wendigo",
      "kitsune",
    ],
  };

  // Adjectives that work with any category
  const adjectives: string[] = [
    "swift",
    "bright",
    "silent",
    "hidden",
    "ancient",
    "cosmic",
    "electric",
    "golden",
    "silver",
    "crimson",
    "azure",
    "verdant",
    "mystic",
    "shadow",
    "radiant",
    "lunar",
    "solar",
    "frozen",
    "burning",
    "gentle",
    "fierce",
    "noble",
    "brave",
    "clever",
    "wild",
    "calm",
    "rapid",
    "steady",
    "bold",
  ];

  // Select word bank based on style
  let wordBank: string[];
  if (style === "random") {
    const categories = Object.keys(wordBanks);
    const randomCategory =
      categories[Math.floor(Math.random() * categories.length)];
    wordBank = wordBanks[randomCategory];
  } else {
    wordBank = wordBanks[style] || wordBanks.random;
  }

  // Filter by max word length if specified
  const filteredAdjectives = adjectives.filter(
    (w) => w.length <= maxWordLength,
  );
  const filteredNouns = wordBank.filter((w) => w.length <= maxWordLength);

  // Pick random words
  const randomAdjective =
    filteredAdjectives[Math.floor(Math.random() * filteredAdjectives.length)];
  const randomNoun =
    filteredNouns[Math.floor(Math.random() * filteredNouns.length)];

  // Apply title case if requested
  if (titleCase) {
    const first =
      randomAdjective.charAt(0).toUpperCase() + randomAdjective.slice(1);
    const second = randomNoun.charAt(0).toUpperCase() + randomNoun.slice(1);
    return `${first} ${second}`;
  }

  return `${randomAdjective} ${randomNoun}`;
}
// For a file-sharing app context:
export function generateAlias(): string {
  // Bias towards tech-friendly, memorable names
  const styles: Array<"tech" | "space" | "nature"> = [
    "tech",
    "space",
    "nature",
  ];
  const randomStyle = styles[Math.floor(Math.random() * styles.length)];
  return generateDeviceName({ style: randomStyle, maxWordLength: 10 });
}
