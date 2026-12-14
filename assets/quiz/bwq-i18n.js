/**
 * Blue Whale Challenge – interface texts (EN / DE).
 * Question content lives in bwq-questions.js.
 * Placeholders: {n}, {total}, {p}, {x}, {score}, {range}, {mid}, {example}.
 */

export const UNITS = {
  en: {
    m: { one: 'metre', other: 'metres', short: 'm' },
    l: { one: 'litre', other: 'litres', short: 'l' },
    kg: { one: 'kg', other: 'kg', short: 'kg', spoken: 'kilograms' },
    years: { one: 'year', other: 'years', short: 'years' },
    months: { one: 'month', other: 'months', short: 'months' },
    days: { one: 'day', other: 'days', short: 'days' }
  },
  de: {
    m: { one: 'Meter', other: 'Meter', short: 'm' },
    l: { one: 'Liter', other: 'Liter', short: 'l' },
    kg: { one: 'kg', other: 'kg', short: 'kg', spoken: 'Kilogramm' },
    years: { one: 'Jahr', other: 'Jahre', short: 'Jahre' },
    months: { one: 'Monat', other: 'Monate', short: 'Monate' },
    days: { one: 'Tag', other: 'Tage', short: 'Tage' }
  }
};

export const STRINGS = {
  en: {
    questionOf: 'Question {n} / {total}',
    progressLabel: 'Question {n} of {total}',
    scoreLabel: 'Score',
    inputPlaceholder: 'Your estimate',
    inputLabel: 'Your estimate in {unit}',
    reveal: 'Reveal answer',
    next: 'Next question',
    toResults: 'See your result',
    yourEstimate: 'Your estimate',
    reference: 'Reference answer',
    estimateWas: 'Your estimate was',
    below: '{p}% below the reference',
    above: '{p}% above the reference',
    times: '{x}× the reference',
    exact: 'right on the reference',
    points: '+{n} points',
    pointsSr: '{n} points',
    totalSoFar: 'Total so far: {score} of {total}',
    rangeNote: 'The source gives a range of {range}. Your score uses the midpoint, {mid}.',
    source: 'Source',
    sources: 'Sources',
    calculation: 'How we calculated this',
    pending: 'Reference value awaiting a final check against the original publication.',
    errors: {
      empty: 'Type a number first. Any guess is fine.',
      invalid: "That doesn't look like a number. Try something like {example}.",
      negative: 'Only positive numbers, please.',
      tooLarge: "That's beyond even a blue whale's scale. Try a smaller number."
    },
    feedback: {
      precise: 'Incredible precision.',
      almost: 'Almost spot on.',
      solid: "That's a solid estimate.",
      bigger: 'Bigger than you imagined?',
      underMid: 'Even more extraordinary than you thought.',
      underFar: 'More than you imagined?',
      overMid: 'A little less than you guessed – still remarkable.',
      overFar: 'The ocean still has a few surprises for you.'
    },
    evidence: {
      'pygmy-measured': 'Pygmy blue whale · measured specimen',
      'pygmy-documented': 'Pygmy blue whale · documented maximum',
      'pygmy-estimate': 'Pygmy blue whale · estimated range',
      'general-estimate': 'Blue whales in general · estimate',
      'general-anatomy': 'Blue whales in general · anatomical reference',
      model: 'Scientific model · not an average'
    },
    results: {
      eyebrow: 'Your result',
      of: 'of {total} points',
      accuracy: 'Estimation score',
      best: 'Best estimate',
      surprise: 'Biggest surprise',
      overview: 'All nine estimates',
      colQuestion: 'Question',
      colEstimate: 'Your estimate',
      colReference: 'Reference',
      colPoints: 'Points',
      share: 'Share your result',
      copied: 'Link copied. Paste it anywhere you like.',
      shareFailed: "Couldn't share automatically. Copy this link: {url}",
      playAgain: 'Play again',
      titleIntro: 'Your title'
    },
    shareText: 'I scored {score}/900 in the Twin Expeditions Blue Whale Challenge. How well do you know the ocean’s greatest giant?',
    shareTitle: 'The Blue Whale Challenge',
    privacyLocal: 'Local mode: your answers stay in this browser and are not sent to us.',
    privacyTracked: 'Your estimates are saved without your name or contact details, so we can see what surprises people most about blue whales.',
    privacySettings: 'Cookie settings',
    resumed: 'Welcome back. We kept your progress.',
    restartConfirm: 'Start over',
    sr: {
      revealed: 'Reference answer: {answer}. Your estimate was {deviation}. {points}. {total}.',
      question: 'Question {n} of {total}: {question}'
    }
  },
  de: {
    questionOf: 'Frage {n} / {total}',
    progressLabel: 'Frage {n} von {total}',
    scoreLabel: 'Punkte',
    inputPlaceholder: 'Deine Schätzung',
    inputLabel: 'Deine Schätzung in {unit}',
    reveal: 'Auflösen',
    next: 'Nächste Frage',
    toResults: 'Zum Ergebnis',
    yourEstimate: 'Deine Schätzung',
    reference: 'Die Antwort',
    estimateWas: 'Deine Schätzung lag',
    below: '{p} % unter dem Referenzwert',
    above: '{p} % über dem Referenzwert',
    times: 'beim {x}-Fachen des Referenzwerts',
    exact: 'genau auf dem Referenzwert',
    points: '+{n} Punkte',
    pointsSr: '{n} Punkte',
    totalSoFar: 'Bisher: {score} von {total}',
    rangeNote: 'Die Quelle nennt eine Spanne von {range}. Für die Punkte zählt die Mitte, also {mid}.',
    source: 'Quelle',
    sources: 'Quellen',
    calculation: 'So haben wir gerechnet',
    pending: 'Der Referenzwert wird noch einmal mit der Originalveröffentlichung abgeglichen.',
    errors: {
      empty: 'Gib zuerst eine Zahl ein. Jede Schätzung zählt.',
      invalid: 'Das ist keine Zahl. Versuch es zum Beispiel mit {example}.',
      negative: 'Bitte nur positive Zahlen.',
      tooLarge: 'Das ist selbst für einen Blauwal zu viel. Versuch es mit einer kleineren Zahl.'
    },
    feedback: {
      precise: 'Unglaublich präzise.',
      almost: 'Fast auf den Punkt.',
      solid: 'Richtig gut geschätzt.',
      bigger: 'Größer als gedacht, oder?',
      underMid: 'Noch erstaunlicher, als du dachtest.',
      underFar: 'Mehr, als du erwartet hättest?',
      overMid: 'Etwas weniger als geschätzt – beeindruckend ist es trotzdem.',
      overFar: 'Das Meer hat noch ein paar Überraschungen für dich.'
    },
    evidence: {
      'pygmy-measured': 'Pygmäen-Blauwal · gemessenes Exemplar',
      'pygmy-documented': 'Pygmäen-Blauwal · dokumentierter Höchstwert',
      'pygmy-estimate': 'Pygmäen-Blauwal · geschätzte Spanne',
      'general-estimate': 'Blauwale allgemein · Schätzung',
      'general-anatomy': 'Blauwale allgemein · anatomischer Richtwert',
      model: 'Wissenschaftliches Modell · kein Durchschnittswert'
    },
    results: {
      eyebrow: 'Dein Ergebnis',
      of: 'von {total} Punkten',
      accuracy: 'Schätzgenauigkeit',
      best: 'Beste Schätzung',
      surprise: 'Größte Überraschung',
      overview: 'Alle neun Schätzungen',
      colQuestion: 'Frage',
      colEstimate: 'Deine Schätzung',
      colReference: 'Antwort',
      colPoints: 'Punkte',
      share: 'Ergebnis teilen',
      copied: 'Link kopiert. Du kannst ihn jetzt überall einfügen.',
      shareFailed: 'Teilen hat nicht geklappt. Kopier dir einfach diesen Link: {url}',
      playAgain: 'Nochmal spielen',
      titleIntro: 'Dein Titel'
    },
    shareText: 'Ich habe {score}/900 Punkte bei der Blauwal-Challenge von Twin Expeditions geholt. Wie gut kennst du das größte Tier der Erde?',
    shareTitle: 'Die Blauwal-Challenge',
    privacyLocal: 'Lokaler Modus: Deine Antworten bleiben in diesem Browser und werden nicht an uns geschickt.',
    privacyTracked: 'Deine Schätzungen werden ohne Namen oder Kontaktdaten gespeichert. So sehen wir, was Menschen an Blauwalen am meisten überrascht.',
    privacySettings: 'Cookie-Einstellungen',
    resumed: 'Schön, dass du wieder da bist. Dein Spielstand ist noch da.',
    restartConfirm: 'Neu starten',
    sr: {
      revealed: 'Die Antwort: {answer}. Deine Schätzung lag {deviation}. {points}. {total}.',
      question: 'Frage {n} von {total}: {question}'
    }
  }
};

export function fill(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? vars[k] : m));
}
