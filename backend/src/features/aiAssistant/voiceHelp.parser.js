// Turns one spoken sentence (English, Tamil or Tanglish) into a complaint or visitor pass draft.
// Nothing is created here: the app shows the draft and the person confirms it.

const CATEGORY_WORDS = [
  ['Plumbing', /plumb|leak|\btap\b|pipe|drain|toilet|flush|water|பிளம்பர்|குழாய்|தண்ணீர்|தண்ணி|ஒழுகு|கசி|thanni|thanneer/i],
  ['Electrical', /electric|power|current|light|\bfan\b|switch|wiring|எலக்ட்ரீஷியன்|மின்|கரண்ட்|லைட்|விளக்கு/i],
  ['HVAC', /\bac\b|air ?con|heater|geyser|\blift\b|elevator|ஏசி|லிஃப்ட்|லிப்ட்/i],
  ['Civil', /carpent|\bdoor\b|window|\bwall\b|tile|paint|கதவு|சுவர்|ஜன்னல்|தச்சர்/i],
  ['Noise', /noise|loud|சத்தம்/i],
  ['Security', /security|theft|stranger|பாதுகாப்பு|திருட/i],
];

const PEOPLE = [
  ['Son', /\bson\b|\bmagan\b|மகன்/i],
  ['Daughter', /daughter|\bmagal\b|\bponnu\b|மகள்|பொண்ணு/i],
  ['Brother', /brother|\banna\b|\bthambi\b|அண்ணன்|தம்பி/i],
  ['Sister', /sister|\bakka\b|\bthangai\b|அக்கா|தங்கை/i],
  ['Mother', /mother|\bmom\b|\bamma\b|அம்மா/i],
  ['Father', /father|\bdad\b|\bappa\b|அப்பா/i],
  ['Relative', /relative|சொந்தக்காரர்|உறவினர்/i],
  ['Friend', /friend|நண்பர்|ஃப்ரெண்ட்/i],
  ['Guest', /guest|visitor|விருந்தினர்|கெஸ்ட்/i],
];

const ARRIVING = /com(e|es|ing)|arriv|visit|\bvar(an|uvan|uvaan|a|anga|uvanga|uvar)\b|varaan|varaanga|வரு|வரான்|வராங்க|வருவ/i;

export function parseTime(text) {
  const clock = text.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?|o'?clock|mani|மணி)/i)
    || text.match(/(?:\bat|\bby)\s+(\d{1,2})(?:[:.](\d{2}))?/i);
  if (!clock) return null;
  let hour = Number(clock[1]);
  const minute = Number(clock[2] || 0);
  if (hour > 23 || minute > 59) return null;
  const suffix = (clock[3] || '').toLowerCase().replace(/\./g, '');
  const morning = suffix === 'am' || /morning|kaalai|காலை/i.test(text);
  const evening = suffix === 'pm' || /evening|night|afternoon|maalai|மாலை|இரவு|மதியம்/i.test(text);
  if (morning && hour === 12) hour = 0;
  else if (evening && hour < 12) hour += 12;
  // A bare "5" almost always means 5 in the evening.
  else if (!morning && hour >= 1 && hour <= 6) hour += 12;
  return { hour, minute };
}

export function parseVoiceCommand(input) {
  const text = String(input || '').trim();
  const dayOffset = /tomorrow|naalai|naalaikku|நாளை|நாளைக்கு/i.test(text) ? 1 : 0;

  const delivery = /deliver|courier|parcel|swiggy|zomato|amazon|flipkart|டெலிவரி|பார்சல்/i.test(text);
  const cab = /\bcab\b|taxi|\buber\b|\bola\b|\bauto\b|டாக்ஸி|ஆட்டோ/i.test(text);
  const person = PEOPLE.find(([, re]) => re.test(text));

  if (delivery || cab || (person && ARRIVING.test(text))) {
    return {
      intent: 'visitor',
      passType: delivery ? 'DELIVERY' : cab ? 'CAB' : 'GUEST',
      visitorName: delivery ? 'Delivery' : cab ? 'Cab' : person[0],
      time: parseTime(text),
      dayOffset,
    };
  }

  const category = CATEGORY_WORDS.find(([, re]) => re.test(text));
  if (category) {
    return { intent: 'complaint', category: category[0], title: text.slice(0, 100) };
  }
  return { intent: 'unknown' };
}
