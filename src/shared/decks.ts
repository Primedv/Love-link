import type {
  ContentItem,
  ContentPack,
  GameId,
  IntensityId,
  IntensityMeta,
  MoodMeta,
  TruthOrDareChoice,
} from './types.ts';

export const ROOM_NAME_SUGGESTIONS = [
  'Our Little Universe',
  'Cuddle Cloud',
  'Secret Garden',
  'Moonlight Club',
  'Cozy Horizon',
  'Velvet Hour',
  'Two Hearts Away',
  'Sunday Sanctuary',
];

export const CODE_WORDS = [
  'MOON',
  'ROSE',
  'GLOW',
  'STAR',
  'WARM',
  'HONEY',
  'CLOUD',
  'AMBER',
  'LILY',
  'COZY',
  'IRIS',
  'DOVE',
  'BLOOM',
  'DREAM',
  'NEST',
  'SWEET',
  'SILK',
  'FERN',
];

export const INTENSITIES: IntensityMeta[] = [
  {
    id: 'sweet_funny',
    label: 'Sweet & Funny',
    shortLabel: 'Sweet & Funny',
    ageRating: 'all',
    summary: 'Warm laughs, cozy quirks, and easy comfort — great for any evening.',
    requires18PlusGate: false,
    consentPrompt: 'Keep things playful, warm, and lighthearted.',
  },
  {
    id: 'flirty',
    label: 'Flirty',
    shortLabel: 'Flirty',
    ageRating: 'all',
    summary: 'Butterflies, charming teasing, and playful tension across the miles.',
    requires18PlusGate: false,
    consentPrompt: 'Light teasing and romantic chemistry — skip anything anytime.',
  },
  {
    id: 'deep_vulnerable',
    label: 'Deep & Vulnerable',
    shortLabel: 'Deep',
    ageRating: 'all',
    summary: 'Honest reflections, feelings, hopes, and growing closer emotionally.',
    requires18PlusGate: false,
    consentPrompt: 'Go at your own pace. Passing or pausing is always okay.',
  },
  {
    id: 'intimate_18',
    label: 'Intimate / Spicy 18+',
    shortLabel: 'Intimate 18+',
    ageRating: '18+',
    summary: 'Consensual late-night confessions and bold dares for consenting adults.',
    requires18PlusGate: true,
    consentPrompt: 'Both partners confirm they are 18+ and comfortable with intimate prompts.',
  },
];

export const INTENSITY_MAP: Record<IntensityId, IntensityMeta> = INTENSITIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<IntensityId, IntensityMeta>
);

export const MOODS: MoodMeta[] = [
  { id: 'cozy', label: 'Cozy', emoji: '☕' },
  { id: 'playful', label: 'Playful', emoji: '✨' },
  { id: 'missing_you', label: 'Missing you', emoji: '💌' },
  { id: 'curious', label: 'Curious', emoji: '🌙' },
  { id: 'tired', label: 'Low energy', emoji: '☁️' },
  { id: 'romantic', label: 'Romantic', emoji: '🌹' },
];

export const CONTENT_PACKS: ContentPack[] = [
  {
    id: 'couple-questions',
    title: 'Couple Questions',
    game: 'couple-questions',
    description: 'Private answers typed secretly and flipped together so neither partner peeks first.',
    howToPlay: 'Answer privately and submit. Once both lock in, the card flips with both answers side by side.',
    isMvp: true,
    coverImage: '/src/assets/images/deck_couple_questions_1798568607303.jpg',
    style: 'open-answer',
  },
  {
    id: 'truth-or-dare',
    title: 'Truth or Dare',
    game: 'truth-or-dare',
    description: '100% long-distance-safe truths and dares designed for calls, video, or cozy text notes.',
    howToPlay: 'Take turns choosing Truth or Dare. Skip or pass anytime with zero pressure.',
    isMvp: true,
    coverImage: '/src/assets/images/deck_truth_dare_1798568607917.jpg',
    style: 'truth-dare',
  },
  {
    id: 'never-have-i-ever',
    title: 'Never Have I Ever',
    game: 'never-have-i-ever',
    description: 'Pick "I have" or "I haven’t" together, tally points, and send reactions across the screen.',
    howToPlay: 'Vote secretly. Matching confessions earn points and spark the best follow-up stories.',
    isMvp: true,
    coverImage: '/src/assets/images/deck_never_have_i_1798568607488.jpg',
    style: 'binary-reveal',
  },
  {
    id: 'would-you-rather',
    title: 'Would You Rather',
    game: 'would-you-rather',
    description: 'Playful and heartfelt two-choice dilemmas that track how often your instincts match.',
    howToPlay: 'Choose A or B secretly. Both picks flip at once to see if you are on the same wavelength.',
    isMvp: false,
    coverImage: '/src/assets/images/deck_this_or_that_1798568607994.jpg',
    style: 'either-or',
  },
  {
    id: 'memory-lane',
    title: 'Memory Lane',
    game: 'memory-lane',
    description: 'Revisit favorite days, first impressions, and tiny milestones worth saving in your journal.',
    howToPlay: 'Share a memory in a sentence or talk it out aloud, then save favorites to your shared journal.',
    isMvp: false,
    style: 'memory-prompt',
  },
  {
    id: 'date-night-roulette',
    title: 'Date Night Roulette',
    game: 'date-night-roulette',
    description: 'Spin up cozy long-distance date ideas — movies, cooking, playlists, and surprise rituals.',
    howToPlay: 'Reveal a date prompt together and lock in whether you both want to schedule it soon.',
    isMvp: false,
    style: 'roulette',
  },
  {
    id: 'love-language-quiz',
    title: 'Love Language Quiz',
    game: 'love-language-quiz',
    description: 'Discover how each partner feels most cared for across words, time, touch, gifts, and acts.',
    howToPlay: 'Pick the option that resonates most with you right now. See both profiles in the post-game recap.',
    isMvp: false,
    style: 'quiz',
  },
];

export const PACK_MAP: Record<GameId, ContentPack> = CONTENT_PACKS.reduce(
  (acc, p) => {
    acc[p.id as GameId] = p;
    return acc;
  },
  {} as Record<GameId, ContentPack>
);

const item = (
  id: string,
  game: GameId,
  intensity: IntensityId,
  text: string,
  extra: Partial<ContentItem> = {}
): ContentItem => ({
  id,
  game,
  intensity,
  age_rating: intensity === 'intimate_18' ? '18+' : 'all',
  text,
  tags: extra.tags ?? [intensity.replace('_', ' ')],
  long_distance_safe: true,
  consent_note:
    extra.consent_note ??
    (intensity === 'intimate_18'
      ? 'Adult 18+ prompt — both partners can skip or pause anytime.'
      : undefined),
  ...extra,
});

export const CONTENT_ITEMS: ContentItem[] = [
  // =========================================================================
  // 1. COUPLE QUESTIONS
  // =========================================================================
  item('cq-sf-1', 'couple-questions', 'sweet_funny', 'What tiny everyday habit of your partner secretly makes you smile?'),
  item('cq-sf-2', 'couple-questions', 'sweet_funny', 'If the two of you competed together on a silly game show, which one would you win?'),
  item('cq-sf-3', 'couple-questions', 'sweet_funny', 'What song instantly reminds you of your partner even on a busy day?'),
  item('cq-sf-4', 'couple-questions', 'sweet_funny', 'If your partner showed up at your door right now with snacks, what should be in the bag?'),
  item('cq-sf-5', 'couple-questions', 'sweet_funny', 'What is the funniest opinion your partner defends with total confidence?'),
  item('cq-sf-6', 'couple-questions', 'sweet_funny', 'What comfort phrase or inside joke makes tough days feel lighter?'),

  item('cq-fl-1', 'couple-questions', 'flirty', 'What is the very first thing you want to do when you are in the same room again?'),
  item('cq-fl-2', 'couple-questions', 'flirty', 'Which look, scent, or outfit makes it hardest for you to stay focused on a call?'),
  item('cq-fl-3', 'couple-questions', 'flirty', 'What compliment have you thought about giving your partner recently and saved for later?'),
  item('cq-fl-4', 'couple-questions', 'flirty', 'What kind of message from your partner instantly gives you butterflies?'),
  item('cq-fl-5', 'couple-questions', 'flirty', 'Describe a completely free evening together with zero alarms in two lines.'),

  item('cq-dv-1', 'couple-questions', 'deep_vulnerable', 'When do you feel most truly understood by your partner, even from afar?', {
    consent_note: 'Take all the time you need — no rush mode is available anytime.',
  }),
  item('cq-dv-2', 'couple-questions', 'deep_vulnerable', 'What quiet reassurance helps you feel safest during long stretches apart?'),
  item('cq-dv-3', 'couple-questions', 'deep_vulnerable', 'What is one thing you have learned about love through your relationship?'),
  item('cq-dv-4', 'couple-questions', 'deep_vulnerable', 'How have you seen your partner grow in a way you genuinely admire?'),
  item('cq-dv-5', 'couple-questions', 'deep_vulnerable', 'What small ritual do you hope you both still keep five years from now?'),

  item('cq-in-1', 'couple-questions', 'intimate_18', 'What kind of closeness or touch do you miss most when you are apart?'),
  item('cq-in-2', 'couple-questions', 'intimate_18', 'Describe your ideal slow, late-night reunion in five words.'),
  item('cq-in-3', 'couple-questions', 'intimate_18', 'What part of your partner’s voice or energy sets the mood fastest for you?'),
  item('cq-in-4', 'couple-questions', 'intimate_18', 'What romantic idea or scenario have you been curious to bring up together?'),
  item('cq-in-5', 'couple-questions', 'intimate_18', 'Do you prefer stretching the anticipation out slowly or skipping straight to the reunion?'),

  // =========================================================================
  // 2. TRUTH OR DARE (All long-distance safe!)
  // =========================================================================
  item('td-sf-t1', 'truth-or-dare', 'sweet_funny', 'What was the exact moment you noticed you were really falling for your partner?', { kind: 'truth' }),
  item('td-sf-t2', 'truth-or-dare', 'sweet_funny', 'What is the silliest dream you have ever had with your partner in it?', { kind: 'truth' }),
  item('td-sf-t3', 'truth-or-dare', 'sweet_funny', 'What nickname do you secretly love hearing most?', { kind: 'truth' }),
  item('td-sf-d1', 'truth-or-dare', 'sweet_funny', 'Give your partner three specific, genuine compliments without pausing.', { kind: 'dare' }),
  item('td-sf-d2', 'truth-or-dare', 'sweet_funny', 'Do a dramatic 15-second movie-trailer narration of how you first met.', { kind: 'dare' }),
  item('td-sf-d3', 'truth-or-dare', 'sweet_funny', 'Send a two-sentence cozy note in chat that your partner can reread tomorrow morning.', { kind: 'dare' }),

  item('td-fl-t1', 'truth-or-dare', 'flirty', 'What is the boldest sweet thought you have had about your partner in the last 48 hours?', { kind: 'truth' }),
  item('td-fl-t2', 'truth-or-dare', 'flirty', 'Which moment together still lives rent-free in your head?', { kind: 'truth' }),
  item('td-fl-d1', 'truth-or-dare', 'flirty', 'Say one honest thing you miss about kissing your partner, slow and steady.', { kind: 'dare', consent_note: 'Works by voice, video, or typed message — your choice.' }),
  item('td-fl-d2', 'truth-or-dare', 'flirty', 'Write a flirty two-line invitation describing your next in-person date.', { kind: 'dare' }),
  item('td-fl-d3', 'truth-or-dare', 'flirty', 'Give your partner a cheesy compliment and keep a straight face for 10 seconds.', { kind: 'dare' }),

  item('td-dv-t1', 'truth-or-dare', 'deep_vulnerable', 'What is one thing you were shy to share early on that feels easy to tell now?', { kind: 'truth' }),
  item('td-dv-t2', 'truth-or-dare', 'deep_vulnerable', 'What part of being long-distance has actually made your bond stronger?', { kind: 'truth' }),
  item('td-dv-d1', 'truth-or-dare', 'deep_vulnerable', 'Share one thing you are genuinely proud of your partner for this month.', { kind: 'dare' }),
  item('td-dv-d2', 'truth-or-dare', 'deep_vulnerable', 'Ask your partner one thoughtful question you have been wanting to hear answered.', { kind: 'dare' }),

  item('td-in-t1', 'truth-or-dare', 'intimate_18', 'What instantly raises the tension or chemistry between you two?', { kind: 'truth' }),
  item('td-in-t2', 'truth-or-dare', 'intimate_18', 'Have you ever worn something specifically hoping your partner would notice on a call?', { kind: 'truth' }),
  item('td-in-d1', 'truth-or-dare', 'intimate_18', 'Describe in three warm sentences what happens in the first ten minutes after closing the front door together.', { kind: 'dare' }),
  item('td-in-d2', 'truth-or-dare', 'intimate_18', 'Send a low-key confession in Whisper chat that your partner may open after the round.', { kind: 'dare' }),

  // =========================================================================
  // 3. NEVER HAVE I EVER
  // =========================================================================
  item('nh-sf-1', 'never-have-i-ever', 'sweet_funny', 'Never have I ever smiled at my phone in public just because your name popped up.'),
  item('nh-sf-2', 'never-have-i-ever', 'sweet_funny', 'Never have I ever checked the weather in your city just to feel closer to your day.'),
  item('nh-sf-3', 'never-have-i-ever', 'sweet_funny', 'Never have I ever fallen asleep during a call and insisted I was just resting my eyes.'),
  item('nh-sf-4', 'never-have-i-ever', 'sweet_funny', 'Never have I ever saved a voice note just to hear your laugh again.'),
  item('nh-fl-1', 'never-have-i-ever', 'flirty', 'Never have I ever changed outfits twice before a video call just to catch your eye.'),
  item('nh-fl-2', 'never-have-i-ever', 'flirty', 'Never have I ever reread a flirty text way too many times in a row.'),
  item('nh-fl-3', 'never-have-i-ever', 'flirty', 'Never have I ever wished you could teleport into the room mid-call.'),
  item('nh-dv-1', 'never-have-i-ever', 'deep_vulnerable', 'Never have I ever felt closer to you from afar than I expected was possible.'),
  item('nh-dv-2', 'never-have-i-ever', 'deep_vulnerable', 'Never have I ever teared up happily over something kind you said.'),
  item('nh-dv-3', 'never-have-i-ever', 'deep_vulnerable', 'Never have I ever caught myself picturing our future together and felt completely calm.'),
  item('nh-in-1', 'never-have-i-ever', 'intimate_18', 'Never have I ever stayed on a call past 2 AM knowing the alarm would hurt.'),
  item('nh-in-2', 'never-have-i-ever', 'intimate_18', 'Never have I ever had a bold dream about you and kept it quiet all morning.'),
  item('nh-in-3', 'never-have-i-ever', 'intimate_18', 'Never have I ever muted myself just to catch my breath after a compliment.'),

  // =========================================================================
  // 4. WOULD YOU RATHER
  // =========================================================================
  item('wyr-sf-1', 'would-you-rather', 'sweet_funny', 'Which cozy Sunday sounds better?', { optionA: 'Slow homemade breakfast in bed', optionB: 'Warm coffee walk in crisp air' }),
  item('wyr-sf-2', 'would-you-rather', 'sweet_funny', 'Which long-distance surprise wins?', { optionA: 'Surprise handwritten postcard', optionB: 'Five-minute bedtime voice memo' }),
  item('wyr-sf-3', 'would-you-rather', 'sweet_funny', 'Pick your couple superpower:', { optionA: 'Teleport for weekend dates', optionB: 'Read each other’s food cravings' }),
  item('wyr-fl-1', 'would-you-rather', 'flirty', 'Pick the better romantic spark:', { optionA: 'Eye contact across a quiet room', optionB: 'A whispered secret right beside you' }),
  item('wyr-fl-2', 'would-you-rather', 'flirty', 'Ideal next date night mood:', { optionA: 'Candlelit corner booth', optionB: 'Late-night rooftop & slow playlist' }),
  item('wyr-fl-3', 'would-you-rather', 'flirty', 'Better text to wake up to:', { optionA: '“Wish you were right here”', optionB: '“I have a surprise planned”' }),
  item('wyr-dv-1', 'would-you-rather', 'deep_vulnerable', 'What helps you feel most connected?', { optionA: 'Three-hour deep talks', optionB: 'Peaceful shared silence' }),
  item('wyr-dv-2', 'would-you-rather', 'deep_vulnerable', 'When life feels heavy, you prefer:', { optionA: 'Warm listening without fixing', optionB: 'Thoughtful perspective & ideas' }),
  item('wyr-in-1', 'would-you-rather', 'intimate_18', 'Set the late-night pace:', { optionA: 'Slow, patient, and teasing', optionB: 'Spontaneous and breathless' }),
  item('wyr-in-2', 'would-you-rather', 'intimate_18', 'Pick the atmosphere:', { optionA: 'Soft candlelight & vinyl', optionB: 'Rain tapping on dark windows' }),

  // =========================================================================
  // 5. MEMORY LANE
  // =========================================================================
  item('ml-sf-1', 'memory-lane', 'sweet_funny', 'What is a funny small detail you still remember from your earliest conversations?'),
  item('ml-sf-2', 'memory-lane', 'sweet_funny', 'Which ordinary day together would you gladly replay from morning to night?'),
  item('ml-fl-1', 'memory-lane', 'flirty', 'What is a look, smile, or moment together that still gives you a spark?'),
  item('ml-fl-2', 'memory-lane', 'flirty', 'Recall the moment distance first stopped feeling awkward and started feeling exciting.'),
  item('ml-dv-1', 'memory-lane', 'deep_vulnerable', 'When did you first feel like your partner truly felt like home?'),
  item('ml-dv-2', 'memory-lane', 'deep_vulnerable', 'What hard moment did you navigate together that taught you something lasting?'),
  item('ml-in-1', 'memory-lane', 'intimate_18', 'What quiet evening memory still feels warm every time you revisit it?'),

  // =========================================================================
  // 6. DATE NIGHT ROULETTE
  // =========================================================================
  item('dn-sf-1', 'date-night-roulette', 'sweet_funny', 'Same Recipe, Two Kitchens: cook the exact same meal on video and rate each other’s plating.', { optionA: 'Book this date', optionB: 'Spin another' }),
  item('dn-sf-2', 'date-night-roulette', 'sweet_funny', 'Blind Playlist Swap: each partner builds a 5-song mood playlist and listens live together.', { optionA: 'Book this date', optionB: 'Spin another' }),
  item('dn-sf-3', 'date-night-roulette', 'sweet_funny', 'Living Room Trivia: invent 5 silly questions about your own life and keep score.', { optionA: 'Book this date', optionB: 'Spin another' }),
  item('dn-fl-1', 'date-night-roulette', 'flirty', 'Dress-Up Video Dinner: candles on both tables, phones away except for each other.', { optionA: 'Book this date', optionB: 'Spin another' }),
  item('dn-dv-1', 'date-night-roulette', 'deep_vulnerable', 'Future Letter Exchange: write short letters to read aloud on your next reunion evening.', { optionA: 'Book this date', optionB: 'Spin another' }),
  item('dn-in-1', 'date-night-roulette', 'intimate_18', 'After-Hours Audio Date: lights low, favorite slow album on, phones strictly on voice only.', { optionA: 'Book this date', optionB: 'Spin another' }),

  // =========================================================================
  // 7. LOVE LANGUAGE QUIZ
  // =========================================================================
  item('ll-1', 'love-language-quiz', 'sweet_funny', 'After a long week apart, what feels most comforting right now?', {
    options: [
      { label: 'Hearing a heartfelt voice note telling me I’m appreciated', category: 'Words' },
      { label: 'Having an uninterrupted evening call with zero distractions', category: 'Quality Time' },
      { label: 'A thoughtful little treat or postcard showing up at my door', category: 'Gifts' },
      { label: 'Someone taking a small task off my plate or helping plan ahead', category: 'Acts' },
      { label: 'Imagining the longest warm hug the second we reunite', category: 'Touch' },
    ],
  }),
  item('ll-2', 'love-language-quiz', 'flirty', 'What instantly makes you feel most wanted by your partner?', {
    options: [
      { label: 'Specific compliments that linger all day', category: 'Words' },
      { label: 'Full attention and staying up a little late just to talk', category: 'Quality Time' },
      { label: 'A surprise photo, song, or small keepsake chosen for me', category: 'Gifts' },
      { label: 'Planning our next date night without being asked', category: 'Acts' },
      { label: 'Talking about the closeness we can’t wait to share', category: 'Touch' },
    ],
  }),
  item('ll-3', 'love-language-quiz', 'deep_vulnerable', 'When you feel overwhelmed or distant, what helps you reconnect fastest?', {
    options: [
      { label: 'Clear, reassuring words about how much I mean to them', category: 'Words' },
      { label: 'Sitting quietly together on a call until things settle', category: 'Quality Time' },
      { label: 'A small reminder tucked away that says “thinking of you”', category: 'Gifts' },
      { label: 'Practical care — checking in, organizing, showing up reliably', category: 'Acts' },
      { label: 'Dreaming aloud about being physically side by side again', category: 'Touch' },
    ],
  }),
  item('ll-4', 'love-language-quiz', 'intimate_18', 'On a calm late-night together, what feels most deeply intimate?', {
    options: [
      { label: 'Whispering honest confessions and desires', category: 'Words' },
      { label: 'Zero clocks, zero screens — fully present with each other', category: 'Quality Time' },
      { label: 'Leaving a small meaningful token for the next morning', category: 'Gifts' },
      { label: 'Setting up the whole cozy atmosphere so my partner can unwind', category: 'Acts' },
      { label: 'Slow, unhurried physical closeness', category: 'Touch' },
    ],
  }),
];

export function getDeckItems(
  gameId: GameId,
  intensity: IntensityId,
  customItems: ContentItem[] = [],
  forceKind?: TruthOrDareChoice
): ContentItem[] {
  const combined = [...CONTENT_ITEMS, ...customItems];
  const exact = combined.filter(
    (c) =>
      c.game === gameId &&
      c.intensity === intensity &&
      (!forceKind || c.kind === forceKind)
  );
  if (exact.length > 0) return exact;
  // Never leak 18+ prompts into non-18+ rooms!
  const allow18 = intensity === 'intimate_18';
  return combined.filter(
    (c) =>
      c.game === gameId &&
      (allow18 || c.age_rating === 'all') &&
      (!forceKind || c.kind === forceKind)
  );
}
