export const EVENT_META = {
  bride: 'Nafisa',
  groom: 'AbdulAzeez',
  coupleTitle: 'Nafisa & AbdulAzeez',
  eventTitle: "Bachelor's Night Showdown",
  creatorName: 'SHITTU QUADRI ADESHINA',
  creatorTribute: 'Created by SHITTU QUADRI ADESHINA in felicitation with the Groom, AbdulAzeez',
  blessingLine: 'Barakallahu lakuma wa baraka alaikuma wa jama’a baynakuma fi khayr'
};

export const GROOMSMAN_ROLES = [
  { id: 'bestman', label: 'Best Man', emoji: '🤵' },
  { id: 'dayone', label: 'Day-One Bro', emoji: '🤝' },
  { id: 'jollof', label: 'Jollof Inspector', emoji: '🍛' },
  { id: 'hypeman', label: 'Chief Hype Man', emoji: '🎤' },
  { id: 'logistics', label: 'Logistics Boss', emoji: '🚘' },
  { id: 'advisor', label: 'Marriage Counselor', emoji: '🧠' },
  { id: 'groom', label: 'The Groom (AbdulAzeez)', emoji: '👑' }
];

export const ROUND_DEFS = [
  {
    id: 'trivia',
    index: 0,
    title: 'Round 1: Groom & Marriage Trivia',
    shortTitle: 'Trivia Showdown',
    subtitle: 'Fast fingers & brotherhood knowledge. Speed and streaks multiply your points!',
    icon: '⚡'
  },
  {
    id: 'mostLikely',
    index: 1,
    title: "Round 2: Who's Most Likely To?",
    shortTitle: 'Groomsmen Vote',
    subtitle: 'Secretly vote for the brother in the room who fits best. Crowd majority scores!',
    icon: '🎯'
  },
  {
    id: 'hotSeat',
    index: 2,
    title: "Round 3: Groom's Hot Seat",
    shortTitle: "Groom's Hot Seat",
    subtitle: 'Guess what AbdulAzeez REALLY picks! Match the Groom for +1,000 points.',
    icon: '👑'
  },
  {
    id: 'felicitations',
    index: 3,
    title: 'Round 4: Felicitations & Barakah Wall',
    shortTitle: 'Felicitations Wall',
    subtitle: 'Send heartfelt prayers, marriage advice & warm wishes to Nafisa & AbdulAzeez.',
    icon: '💍'
  }
];

export const DEFAULT_TRIVIA_QUESTIONS = [
  {
    id: 't1',
    prompt: "According to universal Bro Code, once AbdulAzeez marries Nafisa, what happens to impromptu 11 PM boys' hangouts?",
    options: [
      'Instant approval with zero notice',
      'Requires 48-hour diplomatic clearance from the Office of the Wife',
      'Replaced permanently by voice notes from the couch',
      'Allowed only during leap years'
    ],
    correctIndex: 1,
    timeLimitSec: 20,
    explanation: 'Every seasoned married brother knows: late-night plans now pass through diplomatic clearance!'
  },
  {
    id: 't2',
    prompt: 'At a grand Nigerian wedding reception, which items mysteriously vanish from the groomsmen table in the first 12 minutes?',
    options: [
      'Printed wedding programs',
      'Small chops, puff-puff & chilled Chapman',
      'Table centerpiece flowers',
      'Spare table napkins'
    ],
    correctIndex: 1,
    timeLimitSec: 18,
    explanation: 'Small chops and Chapman have a half-life shorter than a halftime team talk.'
  },
  {
    id: 't3',
    prompt: 'When a groom tells the squad "I am 5 minutes away, just putting on my cap," how long is that in real time?',
    options: [
      'Exactly 300 seconds',
      '30 to 45 business minutes',
      'He is already parked outside',
      'He finished yesterday'
    ],
    correctIndex: 1,
    timeLimitSec: 18,
    explanation: 'Groom Time runs on its own clock—especially while checking the mirror thrice.'
  },
  {
    id: 't4',
    prompt: 'What does the timeless blessing "Barakallahu lakuma wa baraka alaikuma" wish for Nafisa & AbdulAzeez?',
    options: [
      "Allah's continuous blessings and union in goodness",
      'Front-row VIP parking at every mall',
      'Endless Friday Jollof delivery',
      'Zero traffic on every anniversary'
    ],
    correctIndex: 0,
    timeLimitSec: 20,
    explanation: 'A cherished prayer asking Allah to bless the couple and unite them in goodness.'
  },
  {
    id: 't5',
    prompt: 'When Nafisa asks "Does this outfit look nice?" while they are already 20 minutes late, what is AbdulAzeez’s ONLY safe answer?',
    options: [
      '"Try a different color real quick"',
      '"Look at the clock first!"',
      '"Stunning! Worth every second—let’s go, my queen"',
      'Quietly staring at his wristwatch'
    ],
    correctIndex: 2,
    timeLimitSec: 18,
    explanation: 'Golden Husband Rule #1: Never critique an outfit while the clock is ticking!'
  },
  {
    id: 't6',
    prompt: "What is the Best Man & Groomsmen's #1 mission on wedding morning?",
    options: [
      'Confiscating the wedding rings for fun',
      'Keeping AbdulAzeez calm, hydrated, fed, and looking regal on time',
      'Challenging the MC to a freestyle battle',
      'Hiding the car keys until after photos'
    ],
    correctIndex: 1,
    timeLimitSec: 18,
    explanation: 'A true brotherhood keeps the groom smiling, calm, and looking like royalty.'
  },
  {
    id: 't7',
    prompt: "Which move earns instant VIP status when visiting Nafisa & AbdulAzeez's new home?",
    options: [
      'Dropping by unannounced at 7:15 AM',
      'Calling hours ahead AND bringing thoughtful treats',
      'Asking "So when is the naming ceremony?" on day two',
      'Arriving with 12 surprise plus-ones'
    ],
    correctIndex: 1,
    timeLimitSec: 18,
    explanation: 'Advance notice + thoughtful treats = lifetime VIP guest pass!'
  },
  {
    id: 't8',
    prompt: 'In a happy marriage, what does "choosing your battles" truly mean?',
    options: [
      'Debating AC temperature settings every midnight',
      'Letting small habits slide so peace and affection always win',
      'Keeping a scoreboard of who washed dishes last',
      'Giving silent treatment before breakfast'
    ],
    correctIndex: 1,
    timeLimitSec: 20,
    explanation: 'Peace at home is always worth far more than winning a trivial argument.'
  },
  {
    id: 't9',
    prompt: 'Which groomsman skill takes the highest level of focus during the reception?',
    options: [
      'Synchronized entrance steps in matching attire',
      'Keeping full composure while eyeing the Jollof tray',
      'Hyping AbdulAzeez during the couple entrance',
      'All of the above combined!'
    ],
    correctIndex: 3,
    timeLimitSec: 18,
    explanation: 'Groomsmen bring the aura, choreography, and legendary hype!'
  },
  {
    id: 't10',
    prompt: "Who prepared this Bachelor's Night arena in felicitation with AbdulAzeez & Nafisa?",
    options: [
      'The banquet hall sound engineer',
      'SHITTU QUADRI ADESHINA in felicitation with the Groom',
      'A random template generator',
      'The souvenir vendor'
    ],
    correctIndex: 1,
    timeLimitSec: 16,
    explanation: 'Specially crafted by SHITTU QUADRI ADESHINA to celebrate AbdulAzeez & Nafisa!'
  }
];

export const DEFAULT_MOST_LIKELY_QUESTIONS = [
  {
    id: 'ml1',
    prompt: 'Who in this room is MOST LIKELY to shed emotional tears before AbdulAzeez does at the wedding?',
    timeLimitSec: 20
  },
  {
    id: 'ml2',
    prompt: 'Who is MOST LIKELY to somehow walk out of the reception with extra souvenir bags & takeaway packs?',
    timeLimitSec: 20
  },
  {
    id: 'ml3',
    prompt: 'Who will call AbdulAzeez first asking for marriage advice—even though AbdulAzeez is the newlywed?',
    timeLimitSec: 20
  },
  {
    id: 'ml4',
    prompt: 'Who is MOST LIKELY to hijack the MC’s microphone for an unplanned 5-minute speech?',
    timeLimitSec: 20
  },
  {
    id: 'ml5',
    prompt: 'Who is MOST LIKELY to show up stylishly late to the venue blaming "unbelievable traffic"?',
    timeLimitSec: 20
  },
  {
    id: 'ml6',
    prompt: 'Who in the squad is MOST LIKELY to try out-dressing the groomsmen lineup?',
    timeLimitSec: 20
  },
  {
    id: 'ml7',
    prompt: 'Who is MOST LIKELY to stay up late hyping AbdulAzeez with throwback stories?',
    timeLimitSec: 20
  },
  {
    id: 'ml8',
    prompt: 'Who in this room is NEXT IN LINE for his own wedding after AbdulAzeez?',
    timeLimitSec: 20
  }
];

export const DEFAULT_HOTSEAT_QUESTIONS = [
  {
    id: 'hs1',
    prompt: 'When going out together, who takes longer to get ready—AbdulAzeez or Nafisa?',
    options: [
      'Definitely AbdulAzeez (detail perfectionist!)',
      'Definitely Nafisa (beauty takes time!)',
      'Equal tie—both take their sweet time',
      'Whoever is holding the car keys'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs2',
    prompt: "What will be AbdulAzeez's #1 superpower as Nafisa's husband?",
    options: [
      'Calm patience & steady wisdom',
      'Surprise meals & midnight snacks',
      'Thoughtful gifts & grand gestures',
      'Making Nafisa laugh even on tough days'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs3',
    prompt: 'First weekend after the wedding festivities calm down—what meal is AbdulAzeez craving first?',
    options: [
      'Smoky Party Jollof & grilled chicken',
      'Amala, Ewedu & assorted feast',
      'Peppered Suya & ice-cold drink',
      'Zero cooking—just peaceful takeout & rest'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs4',
    prompt: 'When AbdulAzeez & Nafisa disagree on what to watch on TV at night, what happens?',
    options: [
      'Nafisa wins immediately (happy wife, happy life)',
      'AbdulAzeez negotiates halftime rights',
      'They settle it with rock-paper-scissors',
      'Football on phone, movie on TV—harmony!'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs5',
    prompt: 'What quality made AbdulAzeez know Nafisa was "The One"?',
    options: [
      'Her warm heart, kindness & character',
      'Her smile and effortless sense of humor',
      'The instant peace he felt talking to her',
      'Every single one of those combined!'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs6',
    prompt: 'After marriage, how often will AbdulAzeez still make weekend football or boys’ hangout?',
    options: [
      'Every single week—unbroken streak!',
      'Twice a month with advance memo',
      'Special championship matches only',
      'Showing up with Nafisa cheering from the sideline!'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs7',
    prompt: 'Who is better at keeping secrets or planning surprises between AbdulAzeez & Nafisa?',
    options: [
      'AbdulAzeez—master of stealth surprises',
      'Nafisa—reads every clue instantly',
      'Neither—both smile and spoil it early!',
      'Depends who is paying the bill'
    ],
    timeLimitSec: 25
  },
  {
    id: 'hs8',
    prompt: 'Which word best captures how AbdulAzeez feels tonight surrounded by his friends?',
    options: [
      'Deeply Grateful (Alhamdulillah)',
      'Unforgettable Brotherhood',
      'Ready for Forever',
      'Legendary Night!'
    ],
    timeLimitSec: 25
  }
];

export const INITIAL_FELICITATIONS = [
  {
    id: 'fel_creator_quadri',
    authorId: 'creator',
    authorName: 'SHITTU QUADRI ADESHINA',
    authorEmoji: '✨',
    tag: 'Creator & Host Felicitation',
    message:
      'Heartfelt felicitations to my dear brother AbdulAzeez on your marriage to Nafisa! May Almighty Allah bless your union, fill your new home with tranquility, endless laughter, Barakah, and lifelong companionship.',
    createdAt: 1,
    pinned: true,
    spotlighted: true,
    reactions: { heart: 5, fire: 3, pray: 7, laugh: 1 }
  }
];

export const CHEER_EMOJIS = ['🎉', '👑', '💍', '🔥', '🤲', '👏', '🥂'];

export const FELICITATION_TAGS = [
  'Prayers & Barakah',
  'Marriage Wisdom',
  'Bro Code Love',
  'Roast & Cheers'
];
