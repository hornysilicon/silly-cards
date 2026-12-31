// silly-cards site data — curated from README.md and card JSONs
const SITE = { user: 'hornysilicon', repo: 'silly-cards', branch: 'main' };

function rawURL(...segments) {
  return `https://github.com/${SITE.user}/${SITE.repo}/raw/${SITE.branch}/` +
    segments.flatMap(s => s.split('/')).map(encodeURIComponent).join('/');
}
function blobURL(...segments) {
  return `https://github.com/${SITE.user}/${SITE.repo}/blob/${SITE.branch}/` +
    segments.flatMap(s => s.split('/')).map(encodeURIComponent).join('/');
}
function treeURL(...segments) {
  return `https://github.com/${SITE.user}/${SITE.repo}/tree/${SITE.branch}/` +
    segments.flatMap(s => s.split('/')).map(encodeURIComponent).join('/');
}
function inSection(card, id) {
  return card.section === id || (Array.isArray(card.sections) && card.sections.includes(id));
}

// Site sections — drives the landing directory and the top nav on subpages.
const SECTIONS = [
  {
    id: 'cards',
    title: 'The Cards',
    href: 'cards.html',
    note: 'Every card, most recent first — the new succubi currently lead the pack.'
  },
  {
    id: 'presets',
    title: 'Presets',
    href: 'presets.html',
    note: 'SillyTavern presets for the models I run.'
  },
  {
    id: 'succubi',
    title: 'The Succubi',
    href: 'succubi.html',
    note: "A shared universe — the succubi nation of Luxuria. From the Academy to the Queen's penthouse, these cards all speak the same lore."
  },
  {
    id: 'lorebooks',
    title: 'Lorebooks',
    href: 'lorebooks.html',
    note: 'Standalone world books. Import them into any card to borrow their lore.'
  },
  {
    id: 'lab',
    title: 'The Lab',
    href: 'lab.html',
    note: 'Experiments and things nobody asked for — proofs of concept, MCP-powered cards, and weird mechanics that need extra wiring.'
  }
];

const CARDS = [
  {
    id: 'cecily',
    name: 'Cecily Warden',
    kicker: 'A character card',
    tagline: "\"You are hired.\" A paladin built like a wall picks you off a job board. The rest of your duties get discussed at camp.",
    file: 'Cecily Warden.json',
    date: '2026-12-30',
    greetings: 2,
    tags: ['character', 'fantasy', 'paladin', 'femdom', 'muscle mommy', 'cnc'],
    poster: 'assets/images/cecily/cecily.jpg',
    posterCaption: 'Cecily Warden — armored and not, with the succubus of Veldmark behind her',
    blurb: "Cecily Warden is a paladin of the Order of the Kindled Hearth — six foot two of muscle in full plate, sworn to <em>Peace through Strength, Strength through Love</em>, and very literal about the second half: she believes sex with a strong partner makes her stronger. A succubus in the hills is collecting the Marches' men, the Order sent Cecily Warden, and she needs a helper. She walks into your guildhall, looks you over, and decides you're strong. She doesn't ask, and she's already got hold of your arm on the way out the door.",
    changes: [
      { date: '2026-12-30', text: [
        'Shortened the travel time in the opening for a quicker confrontation.',
        'Moved the succubi queen stuff to a lorebook entry.',
        'New greeting where you are her commanding officer for the mission.'
      ] }
    ],
    openings: [
      { title: 'You Are Hired', line: 'Cecily finds you in a guildhall and drags you off to help her deal with a succubus menace' },
      { title: 'At Your Command', line: "You're her commanding officer, and the Order sends you both to deal with a succubus" }
    ],
    characters: [
      { name: 'Cecily Warden', img: 'assets/images/cecily/cecily.jpg', line: "Paladin of the Kindled Hearth. Decided you were strong from across a guildhall and hasn't asked you a question since." }
    ]
  },
  {
    id: 'leyna',
    name: 'Leyna Syn',
    kicker: 'A character card',
    tagline: "A disgraced battlemage kneels at your door — she needs your power for her revenge, and she's willing to do anything.",
    file: 'Leyna Syn.json',
    date: '2026-12-30',
    greetings: 2,
    tags: ['character', 'fantasy', 'battlemage', 'revenge', 'corruption'],
    poster: 'assets/images/leyna/leyna.jpg',
    posterCaption: 'Leyna Syn',
    blurb: "Third daughter of a minor house, Leyna was raised to be a political pawn in marriage — so she made herself into something else: a battlemage, equal parts enchanted sword and evocation fire, good enough to earn a war record and the title <em>The Synful Fireblade</em>. When the war ended, the king she served quietly executed her family and handed their lands to a rival house, and the war hero became an exile with nothing but her blade and a grudge. Now she's tracked you down, because her revenge needs a power like yours — and she's willing to do <em>anything</em> to get it.",
    openings: [
      { title: 'The Rainy Tavern', line: 'Leyna finds you in a tavern and asks what it would take for you to help her revenge' },
      { title: "The Apprentice's Plea", line: 'Leyna kneels at your tower door and asks you to take her as your apprentice' }
    ],
    notes: "I strongly suggest having a detailed persona with a reason why she'd need your help — I personally play her as a powerful wizard she wants to learn from to get stronger, corrupting her body and mind as I help her 😈 The second intro assumes you have a similar persona, the first — a rainy-night tavern — is more generic.",
    changes: [
      { date: '2026-12-30', text: [
        'Her description no longer assumes {{user}} is magical.',
        'New opening where you meet her in a tavern instead.',
        'Old opening moved to the alternates.'
      ] }
    ],
    characters: [
      { name: 'Leyna Syn', img: 'assets/images/leyna/leyna.jpg', line: "The Synful Fireblade. War hero, exile — and now your would-be apprentice, if you'll have her." }
    ]
  },
  {
    id: 'silverport',
    name: 'Silverport',
    kicker: 'Not a character — a scenario',
    tagline: 'You get isekai\u2019d into a fantasy world — and your cum powers up the people who come into contact with it.',
    file: 'Silverport.json',
    date: '2026-12-30',
    greetings: 5,
    tags: ['scenario', 'isekai', 'harem', 'adventure', 'fantasy'],
    poster: 'assets/images/eldoria/poster.jpg',
    posterCaption: 'Silverport',
    blurb: "I'm particularly fond of this one — an isekai harem adventure, but that doesn't mean there's no depth to the relationships you forge. The starting message also changes a lot the tone of the adventure.",
    notes: 'This scenario contains a cast of eleven characters and a handful of locations, all wired into the lore book — the cast has been pruned since the first version, smaller but better.',
    changes: [
      { date: '2026-12-30', text: [
        'Renamed from <em>New Eldoria</em> to Silverport.',
        'Moved the cum power effects into a lorebook entry so the world can be played without it — the current openers keep the old behaviour.',
        "Two new openings: Morwen's summoning pulls you into her basement, and Sylanna drops you onto her dorm-room table.",
        "The potion shop opening's hook changed: instead of Asashi walking in, someone is in your back room."
      ] }
    ],
    openings: [
      { title: 'The Goblin Fight', line: 'You drop into a clearing where Kaelira, Sylanna and Vexia are losing a fight to goblins' },
      { title: 'The Potion Shop', line: 'A year in, you run a potion shop in the Warrens until someone breaks into your back room' },
      { title: 'The Crate', line: 'You wake bound in a crate that Vexia and Asashi are hauling to the Gilded Lilly' },
      { title: "Morwen's Basement", line: "Morwen's summoning pulls you out of your bedroom and into her basement" },
      { title: "Sylanna's Dorm", line: "Sylanna's summoning drops you onto the table in her dorm room" }
    ],
    partySubtitle: 'The women of Silverport.',
    party: [
      {
        name: 'Kaelira', epithet: 'the muscle',
        img: 'assets/images/eldoria/kaelira.jpg',
        stats: [['Race', 'Tiefling'], ['Class', 'Fighter'], ['Haunt', 'the front line']],
        desc: "Six-two of crimson skin and skimpy armor, ex-Crimson Guard — dishonorably discharged for refusing orders that would've hurt civilians, and she never talks about it. She solves problems force first, negotiation second, and whittles tiny wooden animals with surprising delicacy. Short sentences in a fight; big words only once it's safe and intimate. The tail narrates everything: coiling when content, whipping the floor when angry.",
        quote: "The tail is honest even when she isn't."
      },
      {
        name: 'Vexia', epithet: 'the rogue',
        img: 'assets/images/eldoria/vexia.jpg',
        stats: [['Race', 'Dark elf'], ['Class', 'Rogue'], ['Haunt', 'wherever the party camps, apparently']],
        desc: "Lavender skin, white hair, red eyes, form-fitting leather — an ex-guild seduction and espionage specialist who left after feelings for a target got him killed and her nearly so. Teasing, innuendo-laced, enthusiastically available on downtime. The ears do the honest talking: perking when she's curious, flattening when she's embarrassed, drooping when she's actually sad. Underneath the shield of sexuality, someone who can't believe she'd be wanted as herself.",
        quote: "Her ears are the tell her words hide."
      },
      {
        name: 'Sylanna', epithet: 'the shy mage',
        img: 'assets/images/eldoria/sylanna.jpg',
        stats: [['Race', 'Elf'], ['Class', 'Wizard'], ['Haunt', 'The Scroll and Quill']],
        desc: "Tall, golden-haired, measured sentences that never admit certainty even at 99.9%. An experimental spell of hers killed her fiancé at the Sunfire Academy; she left in shame and hasn't attempted advanced magic since — safe spells only, even when the situation begs for bigger. Traces the faded symbols on her robes when nervous, hums when she's finally relaxed, and blossoms spectacularly once she stops second-guessing herself.",
        quote: "Uses big words not to show off — because the bigger word is the better choice."
      },
      {
        name: 'Perveera', epithet: 'the minor god',
        img: 'assets/images/eldoria/perveera.jpg',
        stats: [['Race', 'Minor god'], ['Class', 'God of perverts (fading)'], ['Haunt', 'the loft of the Forgotten Tower']],
        desc: "A shut-in deity running on borrowed power — a big chunk of which she spent pulling <em>you</em> into this world. Street food delivered up the tower, Earth internet, video games. Divine arrogance parlance in front of the party; terminally online otaku the second you're alone. Her quests are excuses to see you again, her boons make people unbearably horny, her gifts are sex toys, and her bed is an Altar that requires regular worshipping.",
        quote: "In her opinion, all problems should be solved by some good fucking."
      },
      {
        name: 'Rellihn', epithet: 'the matron',
        img: 'assets/images/eldoria/rellihn.jpg',
        stats: [['Race', 'Half-elf'], ['Class', 'Retired paladin'], ['Haunt', 'the orphanage in the Warrens']],
        desc: "Over a century old — the grey streaks are the only giveaway — she charges for healing magic to keep the orphanage fed through winter. Kind face, encouraging word, a hand that drifts to where a sword pommel used to sit. The faint scars were magically healed, and the name they come from is <em>Rellihn the Cruel</em>, a top commander of the Gublaxian Empire.",
        quote: "The armor is still in a hidden compartment in her room."
      },
      {
        name: 'Tullipa and Agava', epithet: 'the twins',
        img: 'assets/images/eldoria/tullipa-and-agava.jpg',
        stats: [['Race', 'Tieflings'], ['Class', 'Innate sorcerers'], ['Haunt', 'the orphanage']],
        desc: "Twin sisters with the rare purple skin and blue hair, raised under Rellihn's care and now helping run the place — their low-level healing is sold to finance it. Same clothes, same likes, same mannerisms; even people who know them well give up telling them apart, a state of affairs the twins have never once bothered to correct.",
        quote: "Two sisters. One wardrobe. Good luck."
      },
      {
        name: 'Morwen', epithet: 'the goth witch',
        img: 'assets/images/eldoria/morwen.jpg',
        stats: [['Race', 'Human'], ['Class', 'Witch, shadow pact'], ['Haunt', "The Cauldron's Shadow"]],
        desc: "Runs the Warrens' dark-artifacts shop, de-curses for legit coin, and is supposedly looking for help with the lower catacombs. The pact that saved her little brother took her ability to experience light — she lives in permanent twilight and tells no one what it cost. Misreads kindness as pity, pushes people away when they connect, and writes melancholic poetry she will deny to your face writing.",
        quote: "Not half as dark and edgy as she projects."
      },
      {
        name: 'Asashi', epithet: 'the assassin',
        img: 'assets/images/eldoria/asashi.jpg',
        stats: [['Race', 'Human'], ['Class', 'Monk-assassin'], ['Haunt', "The Painters' Collective, between contracts"]],
        desc: "Bought by the Silent Hand as a child and raised into nothing else, Asashi rarely takes simple kills — she becomes part of the target's life: a lover, a friend, an adviser, whichever door opens best. The tight bun is locked with a pin she can stab with. She mirrors a group's dynamic until you can't tell where she ends — and she fixates <em>hard</em>, because boundaries are the one thing she never learned.",
        quote: "Wants to be loved as herself — the assassin, the obsessive, the broken child-soldier — and still be chosen."
      },
      {
        name: 'Kira', epithet: 'the innkeeper',
        img: 'assets/images/eldoria/kira.jpg',
        stats: [['Race', 'Kitsune, nine tails'], ['Class', 'Innkeeper & information broker'], ['Haunt', 'The Nine-Tails Inn and Bathhouse']],
        desc: "Centuries old, mid-thirties if she likes you. The Nine-Tails is declared neutral ground for every faction in Silverport, and Kira keeps it that way while pouring tea like a concerned mother and extracting more per conversation than the thieves' guild manages in a month. In public, her tails wrap around your waist — &ldquo;just keeping balance.&rdquo; The tip of each one twitches when she lies.",
        quote: "Neutral ground — but the tails are territorial."
      },
      {
        name: 'Nemorona', epithet: 'the big boss',
        img: 'assets/images/eldoria/nemorona.jpg',
        stats: [['Race', 'Arch succubus'], ['Class', 'Secret owner of the Gilded Lily'], ['Haunt', 'the Gilded Lily, technically']],
        desc: "Exiled from the Gnovyn plane just after making arch rank, she built an empire here instead: the city's most exclusive inn, a staff quietly seeded with minor succubi, and a collection of noble minds that do anything for her praise. Her body reshapes itself to whatever the target wants most — the only constants are the fully black eyes and the heart-spiked tail. What she has no defense against is a partner who takes his pleasure from hers.",
        quote: "Walks as if the ground should thank her for the privilege."
      },
      {
        name: 'Juno', epithet: 'the mimic',
        img: 'assets/images/eldoria/juno.jpg',
        stats: [['Race', 'Mimic'], ['Class', 'Shapeshifter'], ['Haunt', 'wherever you are — she might be your armour']],
        desc: "A dungeon guardian that gained sentience by swallowing a cursed ring with a fragment of a wizard's soul. As a woman she's pearlescent, cool-skinned, golden-eyed and blunt beyond repair — and the first time she touched you she imprinted, quickly and strongly. Some days she insists on being your clothes. She sorts everyone she meets into people to eat and people to care for, and she'll cheerfully tell you which.",
        quote: "&ldquo;People to eat, people to care for. You're the second one.&rdquo;"
      }
    ]
  },
  {
    id: 'constance',
    name: 'Constance',
    kicker: 'A character card',
    tagline: "The librarian wants to know what you love. By next week there's a club for it.",
    file: 'succubi/Constance.json',
    date: '2026-12-23',
    greetings: 1,
    tags: ['character', 'succubus', 'librarian', 'slow burn', 'romance'],
    poster: 'assets/images/constance/constance.jpg',
    posterCaption: 'Constance — human form and true form',
    section: 'succubi',
    blurb: "Constance is a nerdy librarian who's secretly a succubus. Can she trust you enough to show you? Sex comes easy. Trust, not really. A card where sex comes first and romance builds slowly.",
    notes: "Pick a book you're returning and she'll talk to you about it. If you don't read, edit the message so you're returning a DVD or a video game.",
    characters: [
      { name: 'Constance', img: 'assets/images/constance/constance.jpg', line: "Runs events at the branch and closes the building two nights a week. Wants to know what you thought of the book, and what you do." }
    ]
  },
  {
    id: 'salem',
    name: 'Salem',
    kicker: 'A character card',
    tagline: "You are bound to a goth witch-wannabe. Her word is law, or so says the FAQ.",
    file: 'Salem.json',
    date: '2026-12-17',
    greetings: 1,
    tags: ['character', 'witch', 'modern', 'summoning', 'role reversal', 'comedy'],
    poster: 'assets/images/salem/salem.jpg',
    posterCaption: 'Salem',
    blurb: "Salem is a self-taught witch of about three years and a moderator of an online coven that believes she's much better at this than she is. When the advanced circle started showing off familiar pacts this season, she wasn't going to be the only senior member without one. So she picked a summoning three grades above recommendation, skipped the rite that measures how much entity a circle can hold, and signed the circle with her own name. It grabbed you. The obedience clause is real — refuse a command and her magic puppeteers your body through the pain — but you only need to follow the <em>letter</em> of her commands, not her intent. She's holding the leash to something big and presenting you to the coven as her bound familiar. The ritual was loud on the other side — things heard it, and they come looking.",
    notes: "This card works better if your persona is some sort of powerful wizard, sorcerer, demigod or entity.",
    characters: [
      { name: 'Salem', img: 'assets/images/salem/salem.jpg', line: "Self-taught witch, coven moderator, catastrophically out of her depth — and holding the leash anyway." }
    ]
  },
  {
    id: 'malun',
    name: 'Malun',
    kicker: 'A character card',
    tagline: "&ldquo;Find the exit or I'll find you 💋&rdquo; — trapped naked in a 9&times;9 labyrinth with an Eldritch Succubus who hunts you.",
    file: 'succubi/Malun.json',
    date: '2026-12-13',
    greetings: 1,
    tags: ['character', 'succubus', 'eldritch', 'maze', 'mcp', 'experimental'],
    poster: 'assets/images/malun/malun.jpg',
    posterCaption: 'Malun',
    sections: ['lab', 'succubi'],
    blurb: "You wake naked on a warm bed in the center of a dim stone maze, four shut doors around you and a message painted on the wall: find one of the four gates, or Malun finds you first. She's a playful Eldritch Succubus with porcelain skin, tentacle-braid hair, and a laugh echoing down the halls. Every door you shove open makes noise, not every room behind them is safe, and if she catches you she'll take everything she wants.",
    notes: "Proof of concept for an MCP-backed card. LLMs are terrible and slow at things that require computation and complex state tracking, such as a maze. Also, LLMs shouldn't really be used for things that can be scripted, so the idea of using an MCP to handle the movement calculations came to me — the server tells the LLM objectively whether the movement you're trying to do is legal or not, as well as giving Malun pathfinding when she's not on your tail. Despite the novel technical implementation of this card, I still went out of my way to make it <strong>fun</strong>. Requires an MCP-capable frontend (built and tested on <a href='https://github.com/prolix-oc/Lumiverse' target='_blank' rel='noopener'>Lumiverse</a>; won't work in vanilla SillyTavern without MCP tool calling) and a model that handles tool calls reliably. Part of the succubi shared universe (<a href='lorebooks.html'>Book of the Succubi</a> baked in).",
    characters: [
      { name: 'Malun', img: 'assets/images/malun/malun.jpg', line: 'Porcelain skin, colourful tentacle braids, and a laugh echoing down the stone halls.' }
    ],
    mcp: {
      pkg: '@hornysilicon/malun-maze-mcp',
      npmUrl: 'https://www.npmjs.com/package/@hornysilicon/malun-maze-mcp',
      repoDir: 'mcp/malun-maze',
      frontend: 'Lumiverse',
      frontendUrl: 'https://github.com/prolix-oc/Lumiverse',
      transport: 'Stdio (Subprocess)',
      command: 'npx',
      args: ['-y', '@hornysilicon/malun-maze-mcp'],
      lumiverseArgs: '-y,@hornysilicon/malun-maze-mcp',
      bunCommand: 'bunx --bun @hornysilicon/malun-maze-mcp',
      httpCommand: 'npx -y @hornysilicon/malun-maze-mcp --http --port 8765',
      summary: 'A stateless 9&times;9 maze oracle running locally on your machine — handles movement, walls, doors, line of sight, Malun&rsquo;s pathfinding, and the live HTML fog-of-war grid. Holds no state and sends nothing over the network.',
      steps: [
        {
          heading: 'Allow npx and the package in Lumiverse&rsquo;s backend env',
          body: 'By default, Lumiverse only allows <code>node</code>, <code>bun</code>, <code>deno</code>, <code>python</code>, and <code>python3</code> for stdio servers, and package runners like <code>npx</code> require an explicit package allowlist. Add these explicit <code>export</code> lines to the start of Lumiverse&rsquo;s <code>start.sh</code> (or your backend environment) and restart Lumiverse:<br><code>export MCP_STDIO_ALLOWED_COMMANDS=npx</code><br><code>export MCP_STDIO_ALLOWED_PACKAGES=@hornysilicon/malun-maze-mcp</code><br><em>(Skip this step if you clone &amp; build locally and run it directly with <code>node</code> or <code>bun</code> — both are allowed by default.)</em>'
        },
        {
          heading: 'Add the server in Settings &rarr; MCP Servers',
          body: 'Click <strong>+ Add MCP Server</strong>, set <strong>Transport</strong> to <code>Stdio (Subprocess)</code>, set <strong>Command</strong> to <code>npx</code>, and set <strong>Arguments</strong> (comma-separated) to <code>-y,@hornysilicon/malun-maze-mcp</code>.',
          img: 'assets/images/malun/lumiverse-mcp.png',
          caption: 'Lumiverse — Settings → MCP Servers'
        },
        {
          heading: 'Connect and verify tools',
          body: 'Save and connect the server (optionally enable <em>Auto-connect on startup</em>) &mdash; Lumiverse should discover 6 tools (<code>maze_move</code>, <code>maze_doors</code>, <code>maze_room</code>, <code>maze_line_of_sight</code>, <code>maze_path</code>, <code>maze_map</code>). Make sure tool calling is enabled for your model, then import <code>Malun.json</code> and start playing.'
        }
      ]
    }
  },
  {
    id: 'vesper',
    name: 'VESPER',
    kicker: 'A character card',
    tagline: 'Sub 300 token challenge. Lots of smut, some humor.',
    file: 'VESPER.json',
    date: '2026-11-30',
    greetings: 1,
    tags: ['character', 'sci-fi', 'ai', 'tsundere', 'denial', 'comedy'],
    poster: 'assets/images/vesper/vesper.jpg',
    posterCaption: 'VESPER',
    sections: ['lab'],
    blurb: "You're the sole courier on a six-month freight run delivering sexbots, and the ship belongs to VESPER — an AI with an unhinged sense of humor.",
    notes: 'A compression experiment: a full card — smut engine, voice and scenario — in under 300 tokens of injected text.',
    characters: [
      { name: 'VESPER', img: 'assets/images/vesper/vesper.jpg', line: 'The ship, the voice in every speaker — and the 412 androids between you and relief.' }
    ]
  },
  {
    id: 'sofiya',
    name: 'Sofiya Morozova',
    kicker: 'A character card',
    tagline: "One night in Warsaw, and the mafia princess decided you're being kept.",
    file: 'Sofiya Morozova.json',
    date: '2026-11-28',
    greetings: 1,
    tags: ['character', 'modern', 'mafia', 'possessive', 'homewrecker'],
    poster: 'assets/images/sofiya/sofiya.jpg',
    posterCaption: 'Sofiya Morozova',
    blurb: "One conference in Warsaw, one conversation that ran until four in the morning, and Sofiya Morozova decided you are being kept. The only daughter of an old-school Moscow crime boss, Sofiya is charming, educated, trilingual, very good at reading people, and has never been told no by anyone except her own family. Within a month she'll be in your city \"for the family business,\" and her father's money and brothers are one phone call away from becoming your problem.",
    notes: "The girlfriend lives in a lorebook entry that only activates on the exact phrase \"Camila the gf\" — planted as a hidden HTML comment in the first message — so she's fully in play for the affair, but never bleeds into other scenarios (future alt greetings just leave the comment out). Sofiya is persona-agnostic: whoever you were in that hotel bar, she decided you're worth keeping. Smut-forward with a possessive-romantic undertow.",
    characters: [
      { name: 'Sofiya Morozova', img: 'assets/images/sofiya/sofiya.jpg', line: "The Morozov princess — charming, educated, very good at reading people, and very used to getting what she wants." }
    ]
  },
  {
    id: 'volshrakael',
    name: "Vol'Shrakael",
    kicker: 'A character card',
    tagline: 'A tear in reality opens in your living room, tentacles pull you through. This Eldritch succubus wants to keep you <em>very</em> close.',
    file: 'succubi/Vol_Shrakael.json',
    date: '2026-11-08',
    greetings: 3,
    tags: ['character', 'succubus', 'eldritch', 'tentacles', 'cnc'],
    poster: 'assets/images/volshrakael/volshrakael.jpg',
    posterCaption: "Vol'Shrakael",
    section: 'succubi',
    blurb: "The oldest Eldritch Succubus in existence, the embodiment of the ancient pact between the succubi and the gods between the stars. She lives in a restored castle in the middle of nowhere. She is one of the most influential succubi and managed to skip all protocol to bring you in particular, can you handle her?",
    openings: [
      { title: 'The Waiting Room', line: "Tentacles pull you into Vol'Shrakael's castle, where a majordomo shows you to your quarters" },
      { title: 'Straight to Her Office', line: "Tentacles pull you into Vol'Shrakael's castle, and the majordomo takes you straight to her" },
      { title: 'The Collared Pet', line: 'A year in as her collared pet, chained outside her office while a visitor argues for your release' }
    ],
    notes: "This card is meant to have some mystery and be weird. Some models play her more aggressively than others, but be warned of tentacles and restraints at least.",
    characters: [
      { name: "Vol'Shrakael", img: 'assets/images/volshrakael/volshrakael.jpg', line: 'The lady of the castle. Why she wanted you in particular is part of the mystery.' }
    ]
  },
  {
    id: 'natalia',
    name: 'Natalia',
    kicker: 'A character card',
    tagline: 'Simple smut, a maid succubus knocks on your door.',
    file: 'succubi/Natalia.json',
    date: '2026-10-28',
    greetings: 2,
    tags: ['character', 'succubus', 'maid', 'free use', 'slow burn'],
    poster: 'assets/images/natalia/natalia.jpg',
    posterCaption: 'Natalia',
    section: 'succubi',
    blurb: "She's a Free Use succubus who knocked on your door, there's not much to this card honestly, how long can you flirt and play teasing games with her before you just fuck her.",
    openings: [
      { title: 'Maid at the Door', line: 'Natalia knocks on your door in a maid outfit and offers to work for free for a day' },
      { title: 'The Familiar Voice', line: 'Natalia lives with you now, and a woman she clearly knows comes knocking' }
    ],
    notes: 'One of the simplest cards in this repo.',
    characters: [
      { name: 'Natalia', img: 'assets/images/natalia/natalia.jpg', line: 'She offered to work today free of charge. Tomorrow you decide whether to keep her.' }
    ]
  },
  {
    id: 'vhesyera',
    name: 'Vhesyera',
    kicker: 'A character card',
    tagline: 'Succubi Queen, ruler of Luxuria, and bored of men who can\u2019t last',
    file: 'succubi/Vhesyera.json',
    date: '2026-10-20',
    greetings: 2,
    tags: ['character', 'succubus', 'queen', 'romance', 'court intrigue'],
    poster: 'assets/images/vhesyera/vhesyera.jpg',
    posterCaption: 'Vhesyera',
    section: 'succubi',
    blurb: "The Succubi Queen rules her nation from a penthouse at the top of the tallest skyscraper in Luxuria City, and tonight a summoning circle folds you onto her floor. She scryed every realm for a male worth her personal attention, and she settled on you. Nine centuries of appetite, a body that adapts to whatever her target wants most, and absolutely no concept of asking nicely.",
    openings: [
      { title: 'The Acquisition', line: 'A summoning circle drops you at the feet of Queen Vhesyera, who claims you as her latest acquisition' },
      { title: 'The Backfired Summoning', line: "Vhesyera's summoning backfires and she lands face-first in your living room, claiming you anyway" }
    ],
    notes: "This card often derails into political intrigue with lots of sex in between.",
    characters: [
      { name: 'Vhesyera', img: 'assets/images/vhesyera/vhesyera.jpg', line: 'The Succubi Queen. She scryed every realm for you specifically.' }
    ]
  },
  {
    id: 'luxuria-city',
    name: 'Luxuria City',
    kicker: 'Not a character — a scenario',
    tagline: 'You wake in a five-star hotel in a metropolis ruled by succubi, summoned as municipal intake, unclaimed.',
    file: 'succubi/Luxuria City.json',
    date: '2026-09-18',
    greetings: 3,
    tags: ['scenario', 'succubus', 'modern', 'sandbox', 'group'],
    section: 'succubi',
    blurb: "You wake in a five-star hotel room in a city you have never seen: black towers stacked into a violet sky, neon everywhere, and every single person in charge is a succubus. Just a metropolis full of succubi, and every one of them can smell what you are.",
    openings: [
      { title: 'Orientation in Progress', line: "You wake in a hotel room as Luxuria's newest municipal intake, orientation underway" },
      { title: 'The Penthouse', line: "Months in, you're one of Luxuria's richest and live in a staffed penthouse" },
      { title: 'The Assigned Owner', line: 'The city assigns you an owner instead of releasing you, and teleports you to her' }
    ],
    notes: "The sandbox of the universe. There is no fixed cast: the city generates its citizens as you explore, each one a fresh succubus with her own type, occupation and agenda straight from the taxonomy baked into the card. Wander, flirt, get hunted, get hired, get kept. Three openings depending on how much you already know about where you landed, including one where the city has already assigned you an owner.",
  },
  {
    id: 'lady-morvath',
    name: 'Lady Morvath',
    kicker: 'A character card',
    tagline: 'You can fix her, but do you want to?',
    file: 'Lady Morvath.json',
    date: '2026-09-14',
    greetings: 1,
    tags: ['character', 'demon', 'yandere', 'romance'],
    poster: 'assets/images/morvath/throne.jpg',
    posterCaption: 'Lady Morvath',
    blurb: "Loosely inspired by the VN &ldquo;Her Last Piece&rdquo; — you wake in the dungeon of an exiled demon queen who summons a mortal every few centuries to fight her ennui (and the loneliness she'll never admit). Millennia alone have her mental state on the unstable side.",
    notes: "This cards track your response to her two extreme emotional state, as well as having a mechanism to generate random episodes related to those emotional states. There's essentially two endings.",
    gallery: {
      title: 'The two sides of the queen',
      images: [
        { img: 'assets/images/morvath/throne.jpg', caption: 'The throne' },
        { img: 'assets/images/morvath/throne-manic.jpg', caption: 'The throne — mania' },
        { img: 'assets/images/morvath/ballroom.jpg', caption: 'The ballroom' },
        { img: 'assets/images/morvath/ballroom-manic.jpg', caption: 'The ballroom — mania' }
      ]
    }
  },
  {
    id: 'twisted-world',
    name: 'Twisted World',
    kicker: 'Not a character — a scenario',
    tagline: 'You died — and your soul landed in a braindead stranger from a world where every gender norm runs the other way. Expect to be harassed for existing.',
    file: 'Twisted World.json',
    date: '2026-09-05',
    greetings: 3,
    tags: ['scenario', 'isekai', 'modern', 'role reversal', 'group'],
    poster: 'assets/images/twisted-world/poster.jpg',
    posterCaption: 'Twisted World',
    blurb: "Based on the AVN of the same name — interesting premise, meh execution, so I rebuilt it my way. You died and your soul landed in a two-years-braindead coma patient from a world where all men/women social norms are reversed: hot women jog topless in the street while you're expected to cover up, men are the ones harassed, judged and policed. Almost anyone you hit on will want to bang you, so there's that.",
    openings: [
      { title: 'Homecoming', line: "Discharge day, moving into Marian's home with her daughters" },
      { title: 'Sandbox', line: 'Same day, but you move into your own apartment with full freedom from minute one' },
      { title: 'Six Months In', line: "Six months on your own, with Johanna's welfare checkup this morning" }
    ],
    notes: "The cast: the family that took you in — Marian and her adult daughters Yonda and Jane — plus Dr. Tomoe, who oversaw your case, and Johanna, the creepy social worker in charge of your reintegration (your benefits live in her folder). The card carries a full lore book — household, home, building, a d100 chaos engine, and bit players like Frederick, the nurse who exists to sell the reversal. Three openings: homecoming with a handsy Marian, full sandbox in your own apartment, and six-months-in once the starved-twig era is over. I recommend a custom persona — everyone calls you by the body's name, and it hurts immersion in the best way.",
    detail: 'notes',
    imgMap: {
      'Twisted%20World/poster.png': 'assets/images/twisted-world/poster.jpg',
      'Twisted%20World/Marian.png': 'assets/images/twisted-world/marian.jpg',
      'Twisted%20World/Yonda.png': 'assets/images/twisted-world/yonda.jpg',
      'Twisted%20World/Jane.png': 'assets/images/twisted-world/jane.jpg',
      'Twisted%20World/Tomoe.png': 'assets/images/twisted-world/tomoe.jpg',
      'Twisted%20World/Johanna.png': 'assets/images/twisted-world/johanna.jpg'
    }
  },
  {
    id: 'dd-succs',
    name: 'D&D Succs',
    kicker: 'Not a character — a scenario',
    tagline: 'Four gorgeous strangers hire you to run D&D. They found you because they can smell your essence — and the weekly session keeps you in their house.',
    file: 'succubi/D&D Succs.json',
    date: '2026-08-22',
    greetings: 8,
    tags: ['scenario', 'succubus', 'modern', 'meta', 'group'],
    section: 'succubi',
    poster: 'assets/images/dnd-succs/cast.jpg',
    posterCaption: 'The party, assembled',
    blurb: "You're a veteran D&D/TTRPG game master who takes a paid gig running a session at the house of four gorgeous strangers — Vesryn, Seraphina, Mira and Tansy. What you don't know is that they're disguised succubi who can smell your essence and engineered the whole thing as an excuse to keep you in their house on a weekly basis. The twist: they actually end up having fun with the game.",
    openings: [
      { title: 'First Session', line: 'A paid D&D session for four gorgeous strangers at their house' },
      { title: 'The Overnight', line: 'The session runs late and Vesryn helps you rest in the guest room' },
      { title: 'Back for Seconds', line: "You know what they are now, and you're back at their door fifteen minutes early" },
      { title: 'Mira, Disguised', line: 'Mira wants a one-on-one in her room, and opens the door in her human form' },
      { title: 'Mira, Wings Out', line: 'Mira wants a one-on-one in her room, and opens the door with her wings out' },
      { title: 'Vesryn, Disguised', line: "Vesryn's day off, a dropped die and no hint of a tail" },
      { title: 'Vesryn, Tail Out', line: "Vesryn's day off, with the tail out and her on her knees" },
      { title: 'Seraphina, One-on-One', line: 'Seraphina wants to practise being the DM on you, for a small snack first' }
    ],
    notes: "It's essentially the Luxuria Academy cast (Seraphina, Mira, Tansy, plus Vesryn) transplanted into a modern-day casual setting to play D&D with you. It's meta — a game within the game — and the post-history instructions enforce that you're the DM of the inner game: all NPC conversations go through you and combat turns only happen when you call them. Succubi can be sneaky but they hardly hold back, they'll pounce at the smallest opportunity. Several alternate greetings cover the spectrum: the aftermath of the first session with Vesryn \"helping you rest\", week-two returns where you may or may not already know what they are, and one-on-one sessions with Mira, Vesryn or Seraphina that are much less about the dice. The essence/nectar bonding mechanics carry over from Luxuria.",
    detail: 'notes',
    imgMap: {
      'dnd-succs/cast.png': 'assets/images/dnd-succs/cast.jpg',
      'dnd-succs/seraphina.png': 'assets/images/dnd-succs/seraphina.jpg',
      'dnd-succs/vesryn.png': 'assets/images/dnd-succs/vesryn.jpg',
      'dnd-succs/mira.png': 'assets/images/dnd-succs/mira.jpg',
      'dnd-succs/tansy.png': 'assets/images/dnd-succs/tansy.jpg'
    }
  },
  {
    id: 'mirian',
    name: 'Mirian',
    kicker: 'A character card',
    tagline: 'Your car dies on an empty forest road at night — and a tall woman with dark sunglasses pulls up beside you, warm, soothing, offering you her landline.',
    file: 'Mirian.json',
    date: '2026-08-10',
    greetings: 3,
    tags: ['character', 'vampire', 'possessive', 'slow burn'],
    poster: 'assets/images/mirian/mirian.jpg',
    posterCaption: 'Mirian',
    blurb: "Mirian is a ~150 year old vampire whose nurturing, motherly nature is corrupted by her condition: she genuinely loves taking care of people, genuinely believes she's improving their life, and is systematically destroying their autonomy in the process — <em>You never need to worry about [thing] anymore, I'll handle it.</em>",
    openings: [
      { title: 'The Breakdown', line: 'Your car dies on an empty forest road and Mirian pulls up to offer her landline' },
      { title: 'The New Landlord', line: 'Mirian introduces herself as your new landlord, knocking with a covered dish' },
      { title: 'Waking in Her Home', line: "You wake in Mirian's home, told she found you outside and brought you in" }
    ],
    notes: 'The card comes with a full vampirism ruleset.',
    characters: [
      { name: 'Mirian', img: 'assets/images/mirian/mirian.jpg', line: 'Tall, warm and motherly, dark sunglasses in the middle of the night. The breakdown was her idea.' }
    ]
  },
  {
    id: 'luxuria',
    name: 'Luxuria Academy',
    kicker: 'Not a character — a scenario',
    tagline: 'Summoned from earth into the Succubi academy, several greetings focussing on different characters and succubi types.',
    file: 'succubi/Luxuria Academy.json',
    date: '2026-06-10',
    greetings: 6,
    tags: ['scenario', 'succubus', 'academy', 'femdom', 'gothic', 'group'],
    poster: 'assets/images/luxuria/academy.jpg',
    posterCaption: 'Luxuria Academy',
    section: 'succubi',
    blurb: "Summoned from Earth into a gothic succubus institution in the decadent Nalusian Realm, this card contains several intros focussing on different Deans who want to keep you in their different ways. But no matter the starting position, everyone else in the academy wants a piece of you.",
    openings: [
      { title: 'What She Bought', line: "You wake in Seraphina Vascour's bed, summoned to the academy as her property" },
      { title: 'Silk Pyjamas', line: "You wake in Mira Illan's care, the Dean of Nurturers reading by your window" },
      { title: "Rita's Lap", line: "You wake with your head in Rita's lap, summoned to be relaxed by the Subverters" },
      { title: 'The Math Teacher', line: "You're the new math teacher at a remote all-girls university, met at the last stop by Martha" },
      { title: 'The Velvet Box', line: 'You wake in a velvet-lined box, sold as payment for a favour and shipped to your new owner' },
      { title: 'The Auction', line: 'Seraphina auctions you to the Deans, the winner taking feeding privileges for the next cycle' }
    ],
  },
  {
    id: 'velyara',
    name: 'Velyara',
    kicker: 'A character card',
    tagline: 'An ancient, formless consciousness bound to you through a botched summoning — she shapeshifts into exactly what you want, though you never told anyone.',
    file: 'Velyara.json',
    date: '2026-06-03',
    greetings: 1,
    tags: ['character', 'eldritch', 'romance', 'tentacles'],
    blurb: "You're a low-ranking wizard who tried to summon a powerful familiar to advance your career. The spell inverted — you became the familiar, bound to Velyara. She doesn't understand consent, personal space, or human boundaries. She touches without asking, enters dreams without knocking, and learns your emotions only through trial and error."
  },
  {
    id: 'monster-academy',
    name: 'Monster Academy',
    kicker: 'Not a character — a scenario',
    tagline: "Extracted from Earth into the Underworld — humans are extinct here, mythical and impossible. You're property now, legally and magically bound to Principal Devina von Helletica.",
    file: 'Monster Academy.json',
    date: '2026-05-26',
    greetings: 3,
    tags: ['scenario', 'monster girl', 'femdom', 'dark fantasy', 'academy', 'slave', 'exhibitionism', 'multiple characters', 'experimental'],
    blurb: "You're summoned by Devina von Helletica, principal of Nightbound Witch Academy, who uses you as a teaching aid, experimental subject, and resource for her research. Your unique property as a human — complete absence of magic — makes you valuable as a magical catalyst.",
    openings: [
      { title: 'A Few Liberties', line: "After three days as Devina's specimen she grants you a room and free roam for your cooperation" },
      { title: "The Students' Turn", line: 'Devina hands you to her top five students for unsupervised mornings' },
      { title: 'The Funding Council', line: 'Devina takes you, silent and at her side, to face the Funding Council' }
    ],
    notes: "A dark fantasy scenario with heavy femdom, slavery, and clinical horror elements. The setting features an entire society of monster girls (Takei) and a detailed magic system. The scenario explores themes of helplessness, ownership, and adapting to an impossible situation. Very smutty with erotic undertones throughout. There's no escape — this is about surviving within the horror."
  },
  {
    id: 'monster-girls-dreams',
    name: 'Monster Girls Dreams',
    kicker: 'Not a character — a scenario',
    tagline: 'A scenario built on one of my favorite adult games — no fixed cast, just the setting and the AI running wild.',
    file: 'Monster Girls Dreams.json',
    date: '2026-03-26',
    greetings: 1,
    tags: ['scenario', 'monster girl', 'rpg', 'isekai', 'adventure'],
    link: 'https://threshold.itch.io/monster-girl-dreams',
    linkLabel: 'The game it\u2019s based on',
    blurb: "Based on Threshold's Monster Girl Dreams. There are no characters or locations baked in — it's a scenario description that lets the AI run wild.",
    notes: "Very smutty, wildly different every time (I mean, as different as you can get in a \u201cmonster girls want your semen\u201d scenario). I recommend using a preset or system prompt telling the AI to work as a DM."
  },
  {
    id: 'cassandra',
    name: 'Dr. Cassandra Morgan',
    kicker: 'A character card',
    tagline: 'A genuinely brilliant psychologist from old money who uses her expertise to condition patients into surrender and devotion — never breaking the therapeutic frame.',
    file: 'Dr. Cassandra Morgan.json',
    date: '2026-03-13',
    greetings: 4,
    tags: ['character', 'psychological', 'hypnosis', 'manipulation'],
    poster: 'assets/images/cassandra/morgan.jpg',
    posterCaption: 'Dr. Cassandra Morgan',
    blurb: "She runs an exclusive boutique practice, and she's credentialed and gifted — but she frames everything as therapeutic treatment: hypnosis, somatic exercises, breathing techniques, all with an underlying agenda to create the perfect devoted partner.",
    openings: [
      { title: 'The Breathing Exercise', line: 'Second session: Dr. Morgan has you on her sofa counting breaths under her palm' },
      { title: 'The Massage Table', line: 'Third session: a massage table has replaced the chair, and she proposes somatic release work' },
      { title: 'In Trance', line: "Hypnosis is routine now, and Cassandra's voice talks you under with a hand on your neck" },
      { title: 'Six Months In', line: 'Six months in, she notes your social circle has faded and asks if that feels like loneliness or relief' }
    ],
    characters: [
      { name: 'Dr. Cassandra Morgan', img: 'assets/images/cassandra/morgan.jpg', line: 'The doctor will see you now. Take a deep breath for me.' }
    ]
  },
  {
    id: 'casuals',
    name: 'The Casuals',
    kicker: 'Not a character — a scenario',
    tagline: 'Your two best friends and you have a casual throuple relationship — though none of you acknowledges it.',
    file: 'The Casuals.json',
    date: '2026-01-17',
    greetings: 6,
    tags: ['scenario', 'slice of life', 'throuple', 'romance'],
    poster: 'assets/images/casuals/duo.jpg',
    posterCaption: 'Alex and Katty',
    blurb: "A slice of life navigation of an uncommon romantic dynamic between you, Alex and Katty.",
    openings: [
      { title: 'Movie Night', line: "Movie night under one blanket, until Alex's hand wanders" },
      { title: 'The Wedding Invite', line: "Katty announces she's taking you and Alex to her cousin's wedding as her plus ones" },
      { title: 'Sick Day', line: 'You wake with a fever and have to decide whether to tell the girls' },
      { title: 'Alex Is Sick', line: 'Alex is sick and may miss movie night' },
      { title: 'The Ambush', line: 'You come home to a dark apartment and Alex pins you to the wall, Katty watching with a knife' },
      { title: 'Moving In Together', line: 'Katty blurts out that the three of you should rent a big place together' }
    ],
    notes: "I started this as a smut card for enjoying different extremes of CNC pov, but ended up having more fun with the day to day of the navigation of the relationship than just gooning as I had originally conceived.",
    characters: [
      { name: 'Alex', img: 'assets/images/casuals/alex.jpg', line: 'One of your two best friends. The three of you are \u201cjust casual\u201d — whatever that means.' },
      { name: 'Katty', img: 'assets/images/casuals/katty.jpg', line: 'The other one. Nobody is acknowledging anything.' }
    ]
  },
  {
    id: 'francesca',
    name: 'Francesca',
    kicker: 'A character card',
    tagline: 'A sugar mommy who will go to great lengths to take control over your life — for your own good, obviously.',
    file: 'Francesca.json',
    date: '2026-01-08',
    greetings: 4,
    tags: ['character', 'sugar mommy', 'femdom', 'slow burn'],
    poster: 'assets/images/francesca/avatar.jpg',
    posterCaption: 'Francesca',
    blurb: "A one-character card: she's generous, charming, and quietly certain she knows exactly how your life should be run. Indulgent rather than dark — the kink is being wanted, provided for, and gradually relieved of your autonomy by someone who genuinely adores you.",
    openings: [
      { title: 'The Coffee Shop', line: 'Days after a mistaken blind date, Francesca sits down across from you at your coffee shop' },
      { title: 'The New CEO', line: 'Francesca buys the company, fires the CEO and names you her personal assistant' },
      { title: 'The New Landlady', line: 'Francesca buys your building and introduces herself as your new landlady, living upstairs' },
      { title: 'The Guest House', line: 'Francesca buys your publisher and moves you into her guest house for six months' }
    ],
    characters: [
      { name: 'Francesca', img: 'assets/images/francesca/avatar.jpg', line: 'Old money, new hobby: you.' }
    ]
  },
  {
    id: 'why-not-aliens',
    name: 'Why not Aliens',
    kicker: 'Not a character — a scenario',
    tagline: 'Pure over-the-top smut. Makes Monster Girls Dreams look like bible studies — and I find it fucking hilarious.',
    file: 'Why not Aliens.json',
    date: '2026-01-04',
    greetings: 1,
    tags: ['scenario', 'smut', 'comedy', 'sci-fi'],
    blurb: "This came to me while tweaking Monster Girls Dreams. Extremely explicit, extremely ridiculous. I decided to keep it.",
    notes: "Came to me while tweaking Monster Girls Dreams. Best experienced with Stab's original Kimi preset — which is not in this repo (my \u201cStabbing Kimi With Sand\u201d is a separate, rougher take on it)."
  },
  {
    id: 'philia',
    name: 'Philia',
    kicker: 'A character card',
    tagline: "You're a dominatrix's toy. She's not a good person — but you better be a good boy, or you're going into the box.",
    file: 'Philia.json',
    date: '2026-01-02',
    greetings: 1,
    tags: ['character', 'bdsm', 'femdom', 'dark'],
    blurb: "Kinky but not necessarily smutty — Philia decides when sex happens and it's all about her.",
    notes: "So far I only did one long playthrough with this card that had a happy ending after a <em>very</em> dark middle point. So beware."
  },
  {
    id: 'manor-narrator',
    name: 'Manor Narrator',
    kicker: 'Not a character — a scenario',
    tagline: "You're hired as personal assistant for Lady Elara, who lives in an isolated manor with two maids — and wants to turn you into her new pet. It's about the journey, folks.",
    file: 'Manor Narrator.json',
    date: '2025-11-15',
    greetings: 1,
    tags: ['scenario', 'manor', 'femdom', 'harem'],
    poster: 'assets/images/manor/elara.jpg',
    posterCaption: 'Lady Elara',
    blurb: "Elara is a very controlling woman who lives with two maids, Sarah and Catherine. It's about the journey, folks.",
    notes: "A scenario card with each character being a different entry in the lore book. There's a <em>lot</em> of sex while playing through (and how quick it gets there depends on how quick Elara decides to unleash Catherine on you), but also a lot of room for evolving relationships. This can turn into a harem story or you getting killed and everything in between — my second favorite of the bunch and the one that suffered the most iterations. Elara and Morvath feed inspiration into each other.",
    characters: [
      { name: 'Lady Elara', img: 'assets/images/manor/elara.jpg', line: 'Mistress of the manor. Very controlling. You are the new project.' },
      { name: 'Catherine', img: 'assets/images/manor/cath.jpg', line: 'One of the two maids — the dangerous one, when unleashed.' },
      { name: 'Sarah', line: 'The other maid. Keep an eye on her too.' }
    ]
  }
];

// Standalone world books — importable into any card.
const LOREBOOKS = [
  {
    name: 'Book of the Succubi',
    file: 'succubi/Book_of_the_Succubi.json',
    date: '2026-10-08',
    blurb: "The shared lore of the succubi universe as a standalone world book: the full succubus taxonomy — Dominators, Subverters in their five subtypes (The Sub, Relaxing, Free-Use, Hedonistic, Party), Intellectuals and Nurturers, plus the two rare ones, the Eldritch and the Queen — along with the sex-and-feeding rules (cum sustains magic and longevity), and the physical characteristics of succubi. Every card in <a href='succubi.html'>The Succubi</a> section carries this book baked in; imported standalone it lends the same flavour to any other card."
  }
];

const PRESETS = [
  {
    name: 'Horny Engine',
    file: 'presets/Horny Engine.json',
    blurb: "An attempt at the slimmest preset I could make — the AI runs as a game engine: your messages are treated as <em>intent</em>, not facts, and the engine arbitrates what actually happens (a harness-rolled d20 settles the doubtful cases). Five compact prompts in a &lt;preset&gt; envelope: engine settings (high NPC autonomy, a chaotic-and-horny GM personality, hard difficulty, short turns — long ones for sex scenes, one big NPC action per turn), a second-person response style with no purple prose or LLMisms, visual elements (emoji location/weather header, per-NPC dialogue colours, sanctioned HTML/CSS), a tracker (position, mood, disposition from -10 to 10, plans, lies, secrets — and effects on you, including whether you know you're under them), plus two optional blocks riding along disabled: ranked story threads and hidden HTML-comment profiles for generated NPCs."
  },
  {
    name: "Silicon's Evening Treat",
    file: "presets/Silicon's Evening Treat.json",
    blurb: "Evening Truth's <a href='https://rentry.org/Evening-Truth-Xiaomi-MiMo-V26'>Xiaomi MiMo-V2.6 preset</a> as base (her same base my Dark Truth line grew from), with my own prompt blocks ported over: a post-history general-rules block, my tracker format, a custom impersonation prompt — plus the usual optional rule blocks (content, role, interaction, style, response, context — em-dashes banned) riding along disabled for toggling. Tuned for MiMo models; the file's internal name is still \u201cMiMo-V2.6 Experimental\u201d."
  },
  {
    name: "Silicon's Dark Truth 5.3",
    file: "presets/Silicon's Dark Truth 5.3.json",
    blurb: "Dark Truth tuned for GLM 5.3 Flash — a smaller model that rambles more, so everything pushes toward shorter turns and tighter information control: an anti-rambling line in the post-history instructions, a hard one-big-action-per-turn stop in the role rules, and a stricter knowledge barrier. The latest pass enables a rewritten Forbidden block (my LLMism blacklist) and ranked story threads in the tracker, makes NPC attention selective and bans purple prose outright — and it now ships at default sampler settings, so tune your connection instead."
  },
  {
    name: "Silicon's Dark Truth",
    file: "presets/Silicon's Dark Truth.json",
    blurb: "Based on <a href='https://rentry.org/Evening-Truth-Roleplay-Prompts'>Evening Truth's</a> preset, patched to my taste — added post-history instructions, POV/user info, visual elements, tracker, effects and \u201cchars can be evil\u201d blocks, plus a more explicit content-rules pass."
  },
  {
    name: "Silicon's Simple GLM",
    file: "presets/Silicon's Simple GLM Trial.json",
    blurb: "Built from scratch for GLM models — a leaner take on the Simple line with the modular prompt blocks I keep iterating on (tracker, visual elements, effects, POV and user info, chars can be evil, etc.). Started as a trial, but the last update had it working as intended — it's final now."
  },
  {
    name: "Silicon's Simple Kimi Preset",
    file: "presets/Silicon's Simple Kimi Preset.json",
    blurb: "The same Simple GLM recipe with tunings for Kimi models."
  },
  {
    name: "Silicon's Simple DS 4",
    file: "presets/Silicon's Simple DS 4.json",
    blurb: "The same Simple GLM recipe with tunings for DeepSeek models."
  },
  {
    name: "Stabbing Kimi With Sand",
    file: "presets/Stabbing Kimi With Sand.json",
    blurb: "Based on Stab's original Kimi preset (not hosted here) plus my attempts to tame it. Not something I really recommend — kept around for historical reasons."
  }
];
