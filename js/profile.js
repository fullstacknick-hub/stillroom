/* Stillroom · profile — six questions, five sleep profiles.
   Scores are plain tallies; ties go to the earlier answer's lean. */
(function () {
  'use strict';

  const TYPES = {
    R: {
      name: 'The Replayer',
      short: 'A busy mind at lights-out',
      desc: 'Your body is ready before your head is. The moment the room goes quiet, the day starts playing back: conversations, lists, small worries. Sleep comes once something else holds your attention gently.',
      notes: ['Thoughts get louder when the room gets quieter.', 'Trying hard to sleep tends to wake you further.', 'Once asleep, you usually stay asleep.'],
      steps: ['Write tomorrow’s three tasks on paper an hour before bed, then close the notebook.', 'Dim the lights at the same time each evening. Screens away for the last half hour.', 'In bed, follow the rain and the long exhale instead of the thoughts.'],
      preset: 'rain', breath: '478'
    },
    L: {
      name: 'The Late Clock',
      short: 'Wide awake when the house goes quiet',
      desc: 'Your natural rhythm runs later than your alarm. Evenings feel like your best hours, so bedtime arrives before tiredness does. The fix is less about effort and more about giving the evening a clear end.',
      notes: ['You feel most alert after 22:00.', 'Mornings are slow, even after a full night.', 'Weekends drift later, Mondays feel harder.'],
      steps: ['Get daylight within an hour of waking, even ten minutes outside.', 'Pick a fixed “lights low” time and let the room tell you it’s night.', 'Keep a steady breathing rhythm going for five minutes once you lie down.'],
      preset: 'hearth', breath: 'coh'
    },
    S: {
      name: 'The Light Sleeper',
      short: 'Every sound in the house',
      desc: 'You hear the fridge, the neighbours, the car two streets away. Small changes in sound or light pull you up out of sleep. A steady, even bed of sound does more for you than silence.',
      notes: ['Sudden noises wake you more than loud steady ones.', 'You sleep better in familiar rooms.', 'Light in the early morning cuts nights short.'],
      steps: ['Make the room as dark as you can: blinds, tape over standby lights.', 'Play a steady masking sound all night, with the sleep timer off.', 'Use the long exhale to settle again after a wake-up instead of checking the time.'],
      preset: 'cocoon', breath: 'tide'
    },
    T: {
      name: 'The Tight Shoulders',
      short: 'The day held in the body',
      desc: 'You carry the day physically: jaw, neck, shoulders, a restless leg. Your mind may be quiet, but your body hasn’t been told it can stop. Slow, physical cues work better for you than mental tricks.',
      notes: ['You notice clenching or tension when you lie down.', 'You shift position a lot before settling.', 'A warm shower or a stretch makes a clear difference.'],
      steps: ['Do five minutes of slow stretching or a warm shower before bed.', 'Lying down, let your jaw hang slightly open and drop your shoulders on each exhale.', 'Use two sighs in a row whenever you notice tension come back.'],
      preset: 'tide', breath: 'sigh'
    },
    E: {
      name: 'The Early Riser',
      short: 'Asleep fast, awake too soon',
      desc: 'Falling asleep is easy. The trouble comes in the early hours, when you wake before the alarm and can’t get back down. The goal is a calm way back in, not a better way to start.',
      notes: ['You often wake between 03:00 and 05:00.', 'You’re tired early in the evening.', 'Once awake, your mind switches on quickly.'],
      steps: ['Push bedtime a little later rather than earlier, even by twenty minutes.', 'Keep the room cool and the curtains heavy for the early hours.', 'If you wake, don’t check the time. Start the box rhythm and let the creek run.'],
      preset: 'creek', breath: 'box'
    }
  };

  const QUESTIONS = [
    {
      q: 'When the light goes off, what usually happens?',
      hint: 'Pick the closest. None of these are wrong.',
      opts: [
        ['My mind starts replaying the day', { R: 2 }],
        ['I’m not tired yet. Night is when I feel most awake', { L: 2 }],
        ['I notice every sound in the house', { S: 2 }],
        ['My body stays tense: jaw, shoulders, legs', { T: 2 }],
        ['I fall asleep fine. It’s later that’s the problem', { E: 2 }]
      ]
    },
    {
      q: 'How long does it usually take you to fall asleep?',
      opts: [
        ['Under fifteen minutes', { E: 2, S: 1 }],
        ['Fifteen to thirty minutes', { T: 1, S: 1 }],
        ['Thirty minutes to an hour', { R: 1, L: 1, T: 1 }],
        ['Longer than an hour', { L: 2, R: 1 }]
      ]
    },
    {
      q: 'What tends to wake you in the night?',
      opts: [
        ['Noise, light, or someone moving', { S: 2 }],
        ['A thought, and then I’m fully awake', { R: 2 }],
        ['Nothing. I just wake too early and stay up', { E: 2 }],
        ['Discomfort or restlessness', { T: 2 }],
        ['I rarely wake once I’m asleep', { L: 1, R: 1 }]
      ]
    },
    {
      q: 'With no alarm for a week, when would you fall asleep?',
      opts: [
        ['Before 22:30', { E: 2 }],
        ['Around 23:00', { S: 1, T: 1 }],
        ['Around midnight', { R: 1, T: 1 }],
        ['After 01:00', { L: 2 }]
      ]
    },
    {
      q: 'By evening, where do you carry the day?',
      opts: [
        ['In my head: lists, conversations, plans', { R: 2 }],
        ['In my body: neck, shoulders, jaw', { T: 2 }],
        ['In my senses: everything feels loud', { S: 2 }],
        ['Nowhere much. I’m just wired', { L: 2 }],
        ['I’m tired already, often by nine', { E: 2 }]
      ]
    },
    {
      q: 'What would help most tonight?',
      hint: 'This one breaks ties.',
      opts: [
        ['Something to hold my attention, gently', { R: 2 }],
        ['Something steady to cover the noise', { S: 2 }],
        ['Something to slow my body down', { T: 2 }],
        ['A clear signal that the day is over', { L: 2 }],
        ['A way back in if I wake early', { E: 2 }]
      ]
    }
  ];

  function score(answers) {
    const tally = { R: 0, L: 0, S: 0, T: 0, E: 0 };
    answers.forEach((a, qi) => {
      if (a == null) return;
      const w = QUESTIONS[qi].opts[a][1];
      Object.keys(w).forEach(k => { tally[k] += w[k]; });
    });
    // tie-break with the last question (stated need), then the first (lights-out)
    const pref = [answers[5], answers[0]].map((a, i) => a == null ? null : Object.keys(QUESTIONS[i === 0 ? 5 : 0].opts[a][1])[0]);
    let best = null;
    Object.keys(tally).forEach(k => {
      if (best == null || tally[k] > tally[best] || (tally[k] === tally[best] && pref.indexOf(k) > -1 && (pref.indexOf(best) === -1 || pref.indexOf(k) < pref.indexOf(best)))) best = k;
    });
    return best;
  }

  window.Profile = { TYPES, QUESTIONS, score };
})();
