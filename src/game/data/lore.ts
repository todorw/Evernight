/** Texts cut into the old stones of Vael ('lore' POIs), and the words of the ending. */

export interface LoreText {
  title: string;
  text: string;
}

export const LORE: LoreText[] = [
  {
    title: 'The First Stone',
    text: "In the days of the sun, Vael was ruled from King's Rest by a line of crowned men. This stone was cut in the reign of the last of them, Aldous the Ninth, called the Steadfast. He asked that his name be cut deep. It was.",
  },
  {
    title: 'Of the Circle',
    text: 'Nine wizards drew the Circle at Hollowmere, that one hearth might burn there whatever came. They were mocked for it. The mockers are not recorded on any stone.',
  },
  {
    title: 'Of the Stranger',
    text: "A lord came out of the north sea in a ship without a sail. He asked the King for a single night's lodging at the Spires. It was granted. It is the same night still.",
  },
  {
    title: "Of the King's Refusal",
    text: "When the sun did not rise, King Aldous rode north with his knights to break the stranger's door. He was thrown down from the causeway. He would not die. He walked home, and sat, and is sitting yet.",
  },
  {
    title: 'Of the Oathless',
    text: 'The knights who rode with the King were offered a choice at the Spires: kneel, or share his fate. Those who knelt wear black. They guard his ruin now, and do not know which lord they serve.',
  },
  {
    title: 'Of the Wyrm',
    text: 'Vharuun came to Glasslake when the mountains were young. It was promised the lake by the first king, in return for peace. No king since has been bold enough to ask for the lake back.',
  },
  {
    title: 'Of the Drowned Wood',
    text: 'The Witchwood was dry once: an orchard, a village, a mill. On the first night the water rose. The lanterns in the trees are lit by a woman who would not leave. Do not mistake the other lights for hers.',
  },
  {
    title: 'Of the Reaper',
    text: 'The old faith taught that Death was a servant, who came when called and not before. When the night fell, he was never dismissed. He keeps the chapel on Gravemoor and waits to be told his work is done.',
  },
  {
    title: 'Of Skyfall',
    text: 'Where the heavens pour, the night is thin. The Maiden has kept that water since before these stones were cut. Ask her nothing about herself. She will answer, and you will not be glad.',
  },
  {
    title: 'Of the Gnomes',
    text: 'The gnomes of the Emberwood were asked what they would do about the unending night. Their answer was recorded in full. It concerns hats.',
  },
  {
    title: 'Of the Smith',
    text: 'The crown of Vael was made by the court smith, Corvin, who also made the seal upon the Spires, at the stranger\'s command, with a blade at his throat. He fled. He was not pursued. That was the cruelty.',
  },
  {
    title: 'The Last Stone',
    text: 'This stone was to be left uncut until the day the sun returns. If you can read these words, a mason lost patience. Forgive him. It has been a long night.',
  },
];

export const ENDING_LINES: string[] = [
  'The Dark Lord falls, and the throne falls with him.',
  'For a breath, nothing changes. The sky hangs violet over the Spires, as it has for longer than anyone can count.',
  'Then, in the east, a line of gold.',
  'In Hollowmere the lanterns gutter one by one, and no one runs to relight them.',
  'An old woman stands in her doorway with a hand before her eyes. Her grandmother was right. It is too bright to look at.',
  'In the Emberwood the gnomes hold an emergency Moot. Breakfast is declared.',
  'Of the nameless knight, the last stone says only this:',
  'They woke in the dark, and walked until it ended.',
  'EVERNIGHT',
];
