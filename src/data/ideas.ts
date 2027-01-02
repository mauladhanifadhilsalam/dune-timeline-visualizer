import type { NovelId } from './types';

/**
 * What the novels are about, kept apart from what happens in them. The events in events.ts are
 * sourced; everything here is a reading of them, and the card says so. Only the lines under
 * `voice` are anyone else's words, and each says whose and where from.
 */

export type ThreadId = 'hero' | 'faith' | 'blood' | 'tribe' | 'sight' | 'earth';

export interface Thread {
  name: string;
  /** What to follow, in a line. */
  asks: string;
}

/** The ideas that run through all six books, each to be followed from card to card. */
export const THREADS: Record<ThreadId, Thread> = {
  hero: { name: 'The hero', asks: 'What it costs a people to be saved.' },
  faith: { name: 'Faith', asks: 'How a myth remakes the lives of those who live by it, and who holds the reins.' },
  blood: { name: 'Blood', asks: 'Sex and breeding as government by other means.' },
  tribe: { name: 'The tribe', asks: 'What binds a people in the desert, and what the city does to it.' },
  sight: { name: 'Foresight', asks: 'What it is like to be shut in with the future.' },
  earth: { name: 'Consequences', asks: 'What a changed planet does to those who changed it.' },
};

export interface Idea {
  event: string;
  thread: ThreadId;
  text: string;
}

/** One reading to a card, on the cards that turn an idea; in story order. */
export const IDEAS: Idea[] = [
  {
    event: 'zensunni-schism',
    thread: 'tribe',
    text: "Being driven from world to world is what makes them one people. The historian Ibn Khaldun called such a bond asabiyyah, born of hardship. Herbert never uses the word, but gives the Fremen handbook the title of Ibn Khaldun's history: Kitab al-Ibar.",
  },
  {
    event: 'paul-born',
    thread: 'blood',
    text: 'The Sisterhood treats birth as engineering: ninety generations of arranged unions, to make one man it could control. It ordered a daughter. Jessica bore a son because her Duke wanted one. The plan had counted everything but love.',
  },
  {
    event: 'hunter-seeker',
    thread: 'faith',
    text: "Mapes is looking for the woman in a prophecy. The Bene Gesserit planted it: their Missionaria Protectiva sows legends on hard worlds, so that a sister in danger will find shelter there. The Fremen have built their hope on someone else's insurance.",
  },
  {
    event: 'stilltent-awakening',
    thread: 'sight',
    text: 'What foresight gives Paul first is fear. Along nearly every road he can see, the same war is waiting with his name on it. He will spend the rest of this book looking for a way round it.',
  },
  {
    event: 'kynes-dies',
    thread: 'earth',
    text: 'Kynes teaches that ecology is the study of consequences. Carried to its end, his dream will drown the worms that make the spice and undo the people the desert made. And the hero he is warned against is the boy he just saved.',
  },
  {
    event: 'jamis-duel',
    thread: 'tribe',
    text: "A man's flesh is his own, but his water belongs to the tribe. Rules as hard as this hold because every life in the sietch depends on them. Out here nobody can afford to be a stranger, and Paul has just stopped being one.",
  },
  {
    event: 'jessica-reverend-mother',
    thread: 'faith',
    text: 'The prophecy was planted, but the rite is real. The whole sietch shares it, and Jessica must now live as the thing she pretended to be. A myth does not have to be true to change how people live.',
  },
  {
    event: 'battle-of-arrakeen',
    thread: 'hero',
    text: 'Stop the story here and Paul is a hero. Just before the battle he has watched Stilgar turn from a friend into a worshipper, and felt the coming war in it. Herbert wrote the next book so that the story would not stop here.',
  },
  {
    event: 'muaddib-jihad',
    thread: 'hero',
    text: "The same man and the same banner, from the other side. It took no villain: the believers believe, and Paul never wanted the war. That is Herbert's case against saviours. The harm does not need a wicked one.",
  },
  {
    event: 'alias-temple',
    thread: 'faith',
    text: "What kept a desert people alive now has gates, guards and a calendar. Faith has become the government. It rules the pilgrims, and it rules Paul as well: no order of his can make them stop believing in him.",
  },
  {
    event: 'stone-burner',
    thread: 'sight',
    text: 'Blind, Paul walks by keeping exactly to a future he has already seen: every step taken before, every word already said. From outside it looks like a miracle. From inside it is a corridor without doors.',
  },
  {
    event: 'twins-born',
    thread: 'blood',
    text: "Irulan drugged Chani because a throne wants an heir of the right blood. Again and again in these books, power comes down to who may bear whose child. This time it costs Chani her life.",
  },
  {
    event: 'paul-walks-desert',
    thread: 'hero',
    text: 'He walks out as any blind Fremen would, and so gives his legend a perfect ending. The man has got away. The religion has all it needs, and nobody left who can contradict it.',
  },
  {
    event: 'alia-regency',
    thread: 'tribe',
    text: 'The Fremen won an empire and moved to town. Some now go without stillsuits, and the old ways wear thin. Ibn Khaldun gave conquerors who settle in cities about three generations before the bond is gone. As a village saying in Dune has it: "Polish comes from the cities; wisdom from the desert."',
  },
  {
    event: 'preacher-killed',
    thread: 'faith',
    text: 'The founder comes back to say that his religion has betrayed him, and is killed by the government that rules in his name. An institution can survive almost anything except its own prophet.',
  },
  {
    event: 'god-emperor-reign',
    thread: 'sight',
    text: 'Leto sees every road and only one on which humanity survives, so he closes the others. The whole species lives shut up inside one man\'s foresight, and so does he. An inscription he leaves behind says that seeing the future "can become a bore".',
  },
  {
    event: 'arrakis-green',
    thread: 'tribe',
    text: 'The dream came true and dissolved the dreamers. The desert made the Fremen, and without it nothing holds them together. What is left are the Museum Fremen, who perform the old rites and no longer know what they were for.',
  },
  {
    event: 'siona',
    thread: 'sight',
    text: 'Everyone else is a script Leto has already read. Siona is the first person he cannot see. After so long shut in with the future, the rebel who wants him dead is also the first open door.',
  },
  {
    event: 'hwi-noree',
    thread: 'blood',
    text: 'Leto has long decided which of his family may have children, and with whom. Hwi turns the method on him: the Ixians have designed a woman to fit his loneliness. He sees it coming, and it works.',
  },
  {
    event: 'leto-death',
    thread: 'hero',
    text: "Paul was loved, and it cost sixty-one billion lives. Leto sets out to be hated, so that people will never again hand themselves to one ruler. It is Herbert's warning turned into a policy, and still one man deciding for everyone.",
  },
  {
    event: 'famine-times',
    thread: 'earth',
    text: 'For thirty-five centuries one ruler gave out what everyone needed, and few remembered how to live without him. Now hunger does what no rebel could: it makes them leave.',
  },
  {
    event: 'sheeana',
    thread: 'faith',
    text: 'It begins again: a child the worms will not harm, priests who need a saint, and a Sisterhood planning to steer whatever religion forms around her. The Sisterhood has seen how this ends. It tries it anyway.',
  },
  {
    event: 'honored-matres',
    thread: 'blood',
    text: 'The Bene Gesserit use sex to breed people. The Honored Matres use it to own them: pleasure as a chain. Both are politics carried on through the body, and each order looks down on the other for it.',
  },
  {
    event: 'chapterhouse-desert',
    thread: 'earth',
    text: 'Kynes wanted to give a desert people a garden. The Sisterhood gives up its own gardens to make a desert, and this time it has counted the price before it starts.',
  },
  {
    event: 'murbella-unites',
    thread: 'tribe',
    text: 'Two orders, each certain that the other is the enemy, joined by a woman who belongs to both. Nothing binds strangers into one people faster than something worse coming after them all.',
  },
];

export interface Threshold {
  /** What the book asks. */
  question: string;
  /** What to watch for in it: a reading. */
  watch: string;
  /** One line that is not ours, and whose it is. */
  voice: { text: string; by: string };
}

/** What stands at the door of each novel, for the tour to stop at and the cards to lead back to. */
export const THRESHOLDS: Record<NovelId, Threshold> = {
  dune: {
    question: 'What happens to a people who are given a saviour?',
    watch:
      'The legend that shelters Paul among the Fremen was planted there long ago by the Bene Gesserit, as a tool. Watch who ends up using whom. And notice where this book chooses to stop.',
    voice: {
      text: '… the difference between a hero and an anti-hero is where you stop the story.',
      by: 'Frank Herbert, interviewed by Willis McNelly, 1969',
    },
  },
  messiah: {
    question: 'What is left of a man who already knows how it ends?',
    watch:
      'Twelve years into a holy war in his name, Paul sees the road ahead so clearly that he can no longer step off it. The most powerful man alive has the least room to move.',
    voice: {
      text: "… he doesn't really want to know everything that's going to happen tomorrow because this is precisely what I do to Paul.",
      by: 'Frank Herbert, on anyone who wishes to see the future, 1969',
    },
  },
  children: {
    question: 'What does winning do to a faith, and to a desert people?',
    watch:
      "Muad'Dib's religion has priests, offices and an army, and no more use for its prophet. The Fremen have water and houses in the city, and keep the old words while the life behind them drains away. Ibn Khaldun had a name for the bond they are losing: asabiyyah.",
    voice: {
      text: "… even when the environment changed, the people didn't change their social mythology, their values, or their ways of relating to one another.",
      by: 'Frank Herbert, on the Fremen, in Mother Earth News, 1981',
    },
  },
  'god-emperor': {
    question: 'What would you give up to be safe?',
    watch:
      'Leto offers what every frightened people asks for: peace, order, and one ruler who sees everything. In return nothing may ever surprise anyone again. He decides who is born. He means them to hate it.',
    voice: {
      text: '… if you really create that kind of a world, you are lowering consciousness.',
      by: "Frank Herbert, on a peace like Leto's, quoted by Tim O'Reilly, 1981",
    },
  },
  heretics: {
    question: 'If no throne can reach you, what can?',
    watch:
      'Humanity has scattered beyond any emperor or oracle. So power looks for a handle that people carry with them. The Sisterhood has managed bloodlines for thousands of years. The Honored Matres come back having made a weapon of desire itself.',
    voice: {
      text: 'You could drag humankind almost anywhere by manipulating the enormous energies of procreation.',
      by: 'Miles Teg, Heretics of Dune',
    },
  },
  chapterhouse: {
    question: 'Can you outlive your enemy without becoming them?',
    watch:
      'The Sisterhood is being hunted to extinction by women it resembles more than it likes to admit. It has to decide what of itself is worth saving: its planet, its rules, or its fear of love.',
    voice: { text: 'It is not that power corrupts but that it is magnetic to the corruptible.', by: 'Chapterhouse: Dune' },
  },
};

const byEvent = new Map(IDEAS.map((i) => [i.event, i]));

/** The reading on an event's card, if it has one, with its place on its thread. */
export function ideaOf(event: string): (Idea & { nth: number; of: number; next: string | null }) | null {
  const idea = byEvent.get(event);
  if (!idea) return null;
  const thread = IDEAS.filter((i) => i.thread === idea.thread);
  const k = thread.indexOf(idea);
  return { ...idea, nth: k + 1, of: thread.length, next: thread[k + 1]?.event ?? null };
}
