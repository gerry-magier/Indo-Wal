/**
 * Blue Whale Challenge – scientific question content (single source of truth).
 *
 * Edit questions here, not in the UI code. Rules:
 *  - Changing a reference value, range or unit of a question => bump that
 *    question's `version` AND the QUIZ_VERSION, and add the new rows to the
 *    database (see supabase/migrations). Old answers keep the reference value
 *    they were scored against, so historical statistics stay correct.
 *  - Text-only edits (wording, explanation, translation) need no version bump.
 *  - tests/quiz/questions.test.mjs checks that this file and the SQL seed agree.
 *
 * evidence:  pygmy-measured | pygmy-documented | pygmy-estimate |
 *            general-estimate | general-anatomy | model
 * verification: verified  = checked against the named source
 *               pending   = source could not be read in full (paywall / scan);
 *                           value taken from the brief, check before release
 */

export const QUIZ_VERSION = 'bwq-2026.1';

const CMP_2015 = {
  title: 'Australian Government (2015). Conservation Management Plan for the Blue Whale 2015–2025.',
  url: 'https://www.legislation.gov.au/F2015L01633/asmade/2015-10-02/text/original/epub/OEBPS/document_2/document_2.html'
};
const GOLDBOGEN_2011 = {
  title: 'Goldbogen, J. A. et al. (2011). Mechanics, hydrodynamics and energetics of blue whale lunge feeding: efficiency dependence on krill density. Journal of Experimental Biology 214, 131–146.',
  url: 'https://doi.org/10.1242/jeb.048157'
};

export const QUESTIONS = [
  {
    id: 'bwq-giant',
    version: 1,
    position: 1,
    answer: 24.4,
    range: null,
    unit: 'm',
    decimals: 1,
    evidence: 'pygmy-documented',
    verification: 'verified',
    underIsBigger: true,
    sources: [CMP_2015],
    graphic: {
      type: 'bars',
      showGuess: true,
      unit: 'm',
      items: [
        { key: 'whale', value: 24.4, shape: 'whale', highlight: true },
        { key: 'buses', value: 24, shape: 'bus', parts: 2 }
      ]
    },
    en: {
      category: 'The giant',
      question: 'How long can a pygmy blue whale grow?',
      displayAnswer: '24.4 metres',
      explanation: "The longest pygmy blue whale listed in Australia's 2015 blue whale conservation plan measured 24.4 metres. Despite its name, the pygmy blue whale can reach the length of two full-sized city buses parked end to end. It is smaller than the Antarctic blue whale, but still one of the largest animals ever to have existed.",
      graphicLabels: { whale: 'Largest recorded pygmy blue whale', buses: 'Two 12-metre city buses' }
    },
    de: {
      category: 'Der Riese',
      question: 'Wie lang kann ein Pygmäen-Blauwal werden?',
      displayAnswer: '24,4 Meter',
      explanation: 'Der längste Pygmäen-Blauwal im australischen Blauwal-Schutzplan von 2015 maß 24,4 Meter. Trotz seines Namens wird der Pygmäen-Blauwal so lang wie zwei Linienbusse hintereinander. Er bleibt zwar kleiner als der Antarktische Blauwal, gehört aber trotzdem zu den größten Tieren, die je gelebt haben.',
      graphicLabels: { whale: 'Größter erfasster Pygmäen-Blauwal', buses: 'Zwei Linienbusse à 12 Meter' }
    }
  },
  {
    id: 'bwq-calf-length',
    version: 1,
    position: 2,
    answer: 6.25,
    range: [6, 6.5],
    unit: 'm',
    decimals: 2,
    evidence: 'pygmy-estimate',
    verification: 'pending',
    underIsBigger: true,
    sources: [
      { title: 'A Global Compilation of Blue Whale Strandings. Marine Mammal Science (2026).', url: 'https://doi.org/10.1111/mms.70275' },
      { title: CMP_2015.title, url: CMP_2015.url }
    ],
    graphic: {
      type: 'bars',
      showGuess: true,
      unit: 'm',
      items: [
        { key: 'calf', value: 6.25, range: [6, 6.5], shape: 'whale', highlight: true },
        { key: 'car', value: 4.5, shape: 'car' },
        { key: 'human', value: 1.8, shape: 'human' }
      ]
    },
    en: {
      category: 'Born a giant',
      question: 'How long is a pygmy blue whale calf at birth?',
      displayAnswer: 'About 6–6.5 metres',
      explanation: 'A newborn pygmy blue whale is already longer than most passenger cars. Although still entirely dependent on its mother, it enters the ocean as one of the largest newborn animals on Earth.',
      graphicLabels: { calf: 'Newborn pygmy blue whale', car: 'Typical car, about 4.5 m', human: 'Adult, 1.8 m' }
    },
    de: {
      category: 'Von Geburt an riesig',
      question: 'Wie lang ist ein Pygmäen-Blauwal-Kalb bei der Geburt?',
      displayAnswer: 'Etwa 6 bis 6,5 Meter',
      explanation: 'Schon das neugeborene Kalb ist länger als die meisten Autos. Es hängt noch ganz von seiner Mutter ab – und ist trotzdem eines der größten Neugeborenen der Welt.',
      graphicLabels: { calf: 'Neugeborener Pygmäen-Blauwal', car: 'Normales Auto, etwa 4,5 m', human: 'Erwachsener Mensch, 1,8 m' }
    }
  },
  {
    id: 'bwq-milk',
    version: 1,
    position: 3,
    answer: 200,
    range: null,
    unit: 'l',
    decimals: 0,
    evidence: 'general-estimate',
    verification: 'verified',
    underIsBigger: true,
    sources: [
      { title: 'North Atlantic Marine Mammal Commission (NAMMCO). Blue whale species profile.', url: 'https://nammco.no/blue-whale/' }
    ],
    graphic: { type: 'grid', count: 200, perRow: 25, unitKey: 'carton' },
    en: {
      category: 'Growing fast',
      question: 'According to NAMMCO, how many litres of milk can a blue whale calf drink in a single day?',
      displayAnswer: 'Up to 200 litres per day',
      explanation: 'That much milk lets a calf put on more than 100 kilograms a day – roughly the weight of an adult human, every 24 hours. Published estimates of milk intake vary, so treat the number as an order of magnitude.',
      graphicLabels: { carton: 'Each square: one 1-litre carton of milk. Every single day.' }
    },
    de: {
      category: 'Wachsen im Eiltempo',
      question: 'Wie viele Liter Milch kann ein Blauwalkalb laut NAMMCO an einem einzigen Tag trinken?',
      displayAnswer: 'Bis zu 200 Liter am Tag',
      explanation: 'Damit legt ein Kalb jeden Tag mehr als 100 Kilo zu – ungefähr ein erwachsener Mensch, alle 24 Stunden. Die veröffentlichten Schätzungen zur Milchmenge gehen auseinander, die Zahl zeigt also eher die Größenordnung.',
      graphicLabels: { carton: 'Jedes Kästchen: ein Liter Milch. Jeden einzelnen Tag.' }
    }
  },
  {
    id: 'bwq-lifespan',
    version: 1,
    position: 4,
    answer: 85,
    range: [80, 90],
    unit: 'years',
    decimals: 0,
    evidence: 'general-estimate',
    verification: 'verified',
    underIsBigger: false,
    sources: [
      { title: 'NOAA Fisheries. Blue Whale species directory.', url: 'https://www.fisheries.noaa.gov/species/blue-whale' }
    ],
    graphic: { type: 'timeline', max: 100, step: 10, range: [80, 90], showGuess: true, unit: 'years' },
    en: {
      category: 'A lifetime in the ocean',
      question: 'What is the estimated average lifespan of a blue whale?',
      displayAnswer: 'Around 80–90 years',
      explanation: "Scientists estimate a whale's age by counting the layers in its waxy earplug. A new layer is laid down every year, a little like the growth rings of a tree.",
      graphicLabels: { range: 'Estimated average lifespan' }
    },
    de: {
      category: 'Ein Leben im Meer',
      question: 'Wie alt wird ein Blauwal nach heutigen Schätzungen im Durchschnitt?',
      displayAnswer: 'Etwa 80 bis 90 Jahre',
      explanation: 'Das Alter eines Wals lesen Forschende an seinem Ohrpfropfen ab. Darin lagert sich jedes Jahr eine neue Wachsschicht ab, ähnlich wie die Jahresringe eines Baums.',
      graphicLabels: { range: 'Geschätzte durchschnittliche Lebensdauer' }
    }
  },
  {
    id: 'bwq-brain',
    version: 1,
    position: 5,
    answer: 6.8,
    range: null,
    unit: 'kg',
    decimals: 1,
    evidence: 'general-anatomy',
    verification: 'pending',
    underIsBigger: true,
    sources: [
      { title: 'Ridgway, S. H. & Van Alstyne, K. R. (2017). The blue whale brain misrepresented by an alcohol dehydrated brain of 3,636 grams. Marine Mammal Science 33, 386–388.', url: 'https://doi.org/10.1111/mms.12364' },
      { title: 'Steinhausen, C. et al. (2016). Multivariate Meta-Analysis of Brain-Mass Correlations in Eutherian Mammals. Frontiers in Neuroanatomy 10:91.', url: 'https://doi.org/10.3389/fnana.2016.00091' }
    ],
    graphic: {
      type: 'circles',
      unit: 'kg',
      items: [
        { key: 'whale', value: 6.8, highlight: true },
        { key: 'human', value: 1.35 }
      ]
    },
    en: {
      category: 'An extraordinary brain',
      question: "How much does a blue whale's brain weigh?",
      displayAnswer: 'Approximately 6.8 kg',
      explanation: 'For decades, reference works listed a blue whale brain of only 3.6 kg – weighed after it had shrunk in alcohol. Compared with its enormous body, the brain is still small: in a study of 115 mammal species, the blue whale had the lowest brain-to-body mass ratio of all. Brain size alone, however, says little about intelligence.',
      graphicLabels: { whale: 'Blue whale brain', human: 'Human brain, about 1.35 kg', note: 'Circle areas to scale' }
    },
    de: {
      category: 'Ein besonderes Gehirn',
      question: 'Wie schwer ist das Gehirn eines Blauwals?',
      displayAnswer: 'Etwa 6,8 kg',
      explanation: 'Jahrzehntelang stand in Fachbüchern ein Blauwalgehirn von nur 3,6 kg – gewogen, nachdem es in Alkohol geschrumpft war. Gemessen am riesigen Körper ist das Gehirn trotzdem klein: In einer Studie mit 115 Säugetierarten hatte der Blauwal das niedrigste Verhältnis von Gehirn- zu Körpergewicht. Wie intelligent ein Tier ist, verrät die Größe des Gehirns allein aber nicht.',
      graphicLabels: { whale: 'Gehirn eines Blauwals', human: 'Menschliches Gehirn, etwa 1,35 kg', note: 'Kreisflächen maßstabsgetreu' }
    }
  },
  {
    id: 'bwq-tongue',
    version: 1,
    position: 6,
    answer: 2600,
    range: null,
    unit: 'kg',
    decimals: 0,
    evidence: 'pygmy-measured',
    verification: 'pending',
    underIsBigger: true,
    sources: [
      { title: 'Omura, H., Ichihara, T. & Kasuya, T. (1970). Osteology of pygmy blue whale with additional information on external and other characteristics. Scientific Reports of the Whales Research Institute 22, 1–27.', url: 'https://www.icrwhale.org/pdf/ScientificReport022.pdf' }
    ],
    graphic: { type: 'grid', count: 35, perRow: 7, unitKey: 'person', shape: 'person' },
    en: {
      category: 'A tongue like no other',
      question: 'How much did the heaviest tongue measured in a study of three pygmy blue whales weigh?',
      displayAnswer: '2,600 kg',
      explanation: "That is roughly the weight of a large SUV. During lunge feeding, the blue whale's tongue helps accommodate enormous volumes of krill-filled seawater before the water is filtered out through its baleen.",
      graphicLabels: { person: 'About 35 adults of 75 kg – on one tongue.' }
    },
    de: {
      category: 'Eine Zunge wie keine andere',
      question: 'Wie schwer war die schwerste Zunge, die Forschende bei drei untersuchten Pygmäen-Blauwalen gewogen haben?',
      displayAnswer: '2.600 kg',
      explanation: 'Das ist ungefähr so viel wie ein großer SUV. Beim Fressen hilft die Zunge, die gewaltigen Mengen krillhaltigen Wassers aufzunehmen, bevor der Wal das Wasser durch seine Barten wieder hinauspresst.',
      graphicLabels: { person: 'Etwa 35 Erwachsene à 75 kg – auf einer Zunge.' }
    }
  },
  {
    id: 'bwq-gulp',
    version: 1,
    position: 7,
    answer: 60000,
    range: null,
    unit: 'l',
    decimals: 0,
    evidence: 'model',
    verification: 'verified',
    underIsBigger: true,
    sources: [GOLDBOGEN_2011],
    graphic: { type: 'grid', count: 400, perRow: 25, unitKey: 'bathtub' },
    en: {
      category: 'One giant gulp',
      question: 'How many litres of seawater and krill can a 22-metre blue whale engulf in a single feeding lunge, according to a scientific model?',
      displayAnswer: 'Approximately 60,000 litres',
      explanation: "Expandable throat grooves allow the whale's mouth to inflate dramatically during feeding. The whale then forces the water back out through its baleen, and the krill stays inside.",
      graphicLabels: { bathtub: 'Each square: one full bathtub of 150 litres. 400 of them, in one mouthful.' }
    },
    de: {
      category: 'Ein einziger Schluck',
      question: 'Wie viele Liter Wasser samt Krill kann ein 22 Meter langer Blauwal laut einem wissenschaftlichen Modell mit einem einzigen Fressstoß aufnehmen?',
      displayAnswer: 'Etwa 60.000 Liter',
      explanation: 'Dank seiner dehnbaren Kehlfurchen bläht sich das Maul beim Fressen gewaltig auf. Danach presst der Wal das Wasser durch seine Barten wieder hinaus – der Krill bleibt drin.',
      graphicLabels: { bathtub: 'Jedes Kästchen: eine volle Badewanne mit 150 Litern. 400 Stück, in einem Schluck.' }
    }
  },
  {
    // Replaces the oesophagus question from the brief: Gil et al. (2024) call the
    // ~25 cm blue whale figure "anecdotal" and do not verify it. See docs.
    id: 'bwq-weaning',
    version: 1,
    position: 8,
    answer: 7,
    range: null,
    unit: 'months',
    decimals: 0,
    evidence: 'general-estimate',
    verification: 'verified',
    underIsBigger: false,
    sources: [
      CMP_2015,
      { title: 'NOAA Fisheries. Blue Whale species directory.', url: 'https://www.fisheries.noaa.gov/species/blue-whale' }
    ],
    graphic: {
      type: 'bars',
      showGuess: false,
      unit: 'm',
      items: [
        { key: 'birth', value: 6.5, range: [6, 7], shape: 'whale' },
        { key: 'weaned', value: 16, shape: 'whale', highlight: true }
      ]
    },
    en: {
      category: 'On its own',
      question: 'Approximately how many months does a blue whale calf nurse before being weaned?',
      displayAnswer: 'About 7 months',
      explanation: "By the time it stops drinking its mother's milk, a blue whale calf may already be around 16 metres long – up from roughly 6 to 7 metres at birth. That is about ten metres of growth in seven months.",
      graphicLabels: { birth: 'At birth, 6–7 m', weaned: 'At weaning, about 16 m' }
    },
    de: {
      category: 'Auf eigenen Flossen',
      question: 'Wie viele Monate trinkt ein Blauwalkalb ungefähr bei seiner Mutter, bevor es entwöhnt wird?',
      displayAnswer: 'Etwa 7 Monate',
      explanation: 'Wenn es keine Milch mehr trinkt, kann ein Blauwalkalb schon rund 16 Meter lang sein – bei der Geburt waren es etwa 6 bis 7 Meter. Das sind rund zehn Meter Wachstum in sieben Monaten.',
      graphicLabels: { birth: 'Bei der Geburt, 6–7 m', weaned: 'Beim Abstillen, etwa 16 m' }
    }
  },
  {
    id: 'bwq-energy',
    version: 1,
    position: 9,
    answer: 125,
    range: null,
    unit: 'days',
    decimals: 0,
    evidence: 'model',
    verification: 'verified',
    underIsBigger: true,
    sources: [GOLDBOGEN_2011],
    graphic: { type: 'grid', count: 365, highlight: 125, perRow: 30, unitKey: 'day' },
    en: {
      category: 'The energy of a giant',
      question: "In a particularly dense krill swarm, how many days' worth of human calories could a 22-metre blue whale capture in a single feeding lunge?",
      displayAnswer: 'Approximately 125 days',
      explanation: 'A scientific feeding model estimates that one lunge in exceptionally dense krill could capture around 249,000 dietary calories. At 2,000 calories per day, that is more than four months of human energy requirements in a single mouthful. This is purely an energy comparison, not a diet anyone could live on.',
      calculation: '22 m whale · 60 m³ engulfed · 4.5 kg krill per m³ (the densest swarm in the model) = 270 kg krill · × 3,864 kJ per kg (the energy value the model credits per kg of krill) ≈ 1,043,280 kJ ≈ 249,350 kcal · ÷ 2,000 kcal per day ≈ 125 days.',
      graphicLabels: { day: 'One year, day by day. Highlighted: the energy of one lunge.' }
    },
    de: {
      category: 'Die Energie eines Riesen',
      question: 'In einem besonders dichten Krillschwarm: Wie vielen Tagen Kalorienbedarf eines Menschen entspricht das, was ein 22 Meter langer Blauwal mit einem einzigen Fressstoß aufnimmt?',
      displayAnswer: 'Etwa 125 Tage',
      explanation: 'Ein wissenschaftliches Modell schätzt, dass ein einziger Fressstoß in sehr dichtem Krill rund 249.000 Kilokalorien bringen kann. Bei 2.000 kcal am Tag sind das mehr als vier Monate Energiebedarf eines Menschen – in einem Maul voll. Das ist ein reiner Energievergleich, keine Ernährung, von der jemand leben könnte.',
      calculation: '22-m-Wal · 60 m³ aufgenommen · 4,5 kg Krill pro m³ (der dichteste Schwarm im Modell) = 270 kg Krill · × 3.864 kJ pro kg (der Energiewert, den das Modell pro kg Krill ansetzt) ≈ 1.043.280 kJ ≈ 249.350 kcal · ÷ 2.000 kcal pro Tag ≈ 125 Tage.',
      graphicLabels: { day: 'Ein Jahr, Tag für Tag. Hervorgehoben: die Energie eines Fressstoßes.' }
    }
  }
];

export const MAX_SCORE = QUESTIONS.length * 100;

/** Score bands for the final title (inclusive bounds). */
export const TITLES = [
  { min: 0, max: 449, key: 'explorer', en: 'Ocean Explorer', de: 'Auf Entdeckungstour' },
  { min: 450, max: 629, key: 'adventurer', en: 'Ocean Adventurer', de: 'Hochseetauglich' },
  { min: 630, max: 809, key: 'enthusiast', en: 'Blue Whale Enthusiast', de: 'Blauwal-Fan' },
  { min: 810, max: 900, key: 'expert', en: 'Ocean Giant Expert', de: 'Profi für Meeresriesen' }
];
