/**
 * Rule-based help that works without the AI model (and so without using the free quota):
 *  - rephrases everyday and Tanglish requests into wording the conversation engine understands
 *  - answers "how / where" questions with steps and a button, only for screens the user's role allows
 */

const VENUM = '(?:venum|vendum|வேண்டும்|வேணும்|pannanum|pannunga|pannu|podu|பண்ணு)';

const REPHRASINGS = [
  // A bare request to complain, however it is spelled, starts the complaint form.
  [/^(?:i (?:want|need) to |i have a |please |pls )?(?:(?:raise|register|file|lodge|add|make|give) )?(?:a |an |one )?(?:complain|complaint|complaints|complint|compliant)(?: (?:please|pls))?[.!]?$|^(?:i (?:want|need) to )complain[.!]?$|(?:complaint|complain|புகார்).*(?:podanum|kudukkanum|kodukkanum|கொடுக்க|போடணும்)/i, 'raise complaint'],
  [/(?:கட்ட வேண்டும்|கட்டணும்|பாக்கி|நிலுவை)|\bevlo\b.*\b(?:kattanum|due|bill)\b/i, 'how much do i owe'],
  [/வாலட்|வாலெட்/i, 'wallet balance'],
  [/(?:அறிவிப்பு|\bnotice).*(?:காட்டு|இருக்கா|என்ன|kaatu|irukk?a)/i, 'show notices'],
  [/(?:புக்கிங்|\bbooking).*(?:காட்டு|\bkaatu\b)/i, 'my bookings'],
  [/(?:புகார்|\bcomplaint\b).*(?:நிலை|என்ன ஆச்சு|\bstatus\b|\benna aa?chu\b)/i, 'my complaint status'],
  [new RegExp(`^(?!.*\\b(?:how|where)\\b).*(?:\\b(?:i )?(?:need|want)\\b.*\\bpass\\b|\\bpass\\b.*${VENUM}|பாஸ்.*${VENUM})`, 'i'), 'create visitor pass'],
  [/^(?!(?:is|did|has)\b)(?!.*\b(?:how|where|who)\b).*\bmy (?:son|daughter|friend|brother|sister|mother|father|mom|dad|relative|guest)\b.*\b(?:is |are )?(?:coming|arriving|visiting)\b/i, 'create visitor pass'],
  [new RegExp(`(?:\\bamenit\\w*\\b|\\bbook\\w*\\b|புக்).*${VENUM}`, 'i'), 'book amenity'],
  [new RegExp(`(?:\\bcomplaint\\b|புகார்).*${VENUM}`, 'i'), 'raise complaint'],
  [/^(?:i (?:want|need) to )?(?:pay|clear)\b.*\b(?:bills?|dues|maintenance)\b|(?:bill|dues).*(?:kattanum|katta)/i, 'show my maintenance dues'],
];

// Spoken names of facilities, including Tamil script.
const FACILITIES = [
  ['basketball court', /basket ?ball|கூடைப்பந்து|பாஸ்கெட்/i],
  ['badminton court', /badminton|shuttle|பேட்மிண்டன்|இறகுப்பந்து/i],
  ['tennis court', /tennis|டென்னிஸ்/i],
  ['swimming pool', /swimming|\bpool\b|நீச்சல்/i],
  ['gym', /\bgym\b|ஜிம்|உடற்பயிற்சி/i],
  ['clubhouse', /club ?house|கிளப்/i],
  ['party hall', /\bhall\b|ஹால்|மண்டபம்/i],
];

/** Rewrites a booking sentence in English, Tanglish or Tamil into one plain English form. */
export function normalizeBooking(text) {
  // English already works: only tidy the spellings the engine misses, so no words are lost.
  if (!/[\u0B80-\u0BFF]|\b(?:pannunga|pannu|pannanum|podu|venum|vendum|manikku|mani|perukku|innaiku|inniku|naalai|naalaikku)\b/i.test(text)) {
    const tidied = text.replace(/basket ball/gi, 'basketball').replace(/\b(\d{1,2})\.(\d{2})\s*(a\.?m\.?|p\.?m\.?)/gi, '$1:$2 $3');
    return tidied === text ? null : tidied;
  }
  if (!/\bbook\b|\bbooking\b|\breserve\b|புக்|முன்பதிவு/i.test(text)) return null;
  if (/cancel|ரத்து|\bmy booking|\bhow\b|\bwhere\b|\beppadi\b|எப்படி|எங்கே/i.test(text)) return null;
  const facility = FACILITIES.find(([, re]) => re.test(text));
  if (!facility) return null;

  const parts = [`book ${facility[0]}`];
  const people = text.match(/(\d{1,2})\s*(?:members?|people|persons?|per(?:ukku)?\b|பேர)/i);
  if (people) parts.push(`for ${Number(people[1])} people`);
  if (/\btoday\b|\binn?ai(?:ku|kku)\b|\bindru\b|இன்று|இன்னைக்கு/i.test(text)) parts.push('today');
  else if (/\btomorrow\b|\bnaalai(?:ku|kku)?\b|நாளை/i.test(text)) parts.push('tomorrow');

  const time = text.match(/(\d{1,2})(?:[.:](\d{2}))?\s*(a\.?m\b\.?|p\.?m\b\.?|o'?clock|mani(?:kku|ku)?\b|மணி)/i)
    || text.match(/\bat\s+(\d{1,2})(?:[.:](\d{2}))?/i);
  if (time && Number(time[1]) <= 23) {
    let hour = Number(time[1]);
    const suffix = (time[3] || '').toLowerCase().replace(/\./g, '');
    const morning = suffix === 'am' || /morning|kaalai|காலை/i.test(text);
    const evening = suffix === 'pm' || /evening|night|maalai|madhiyam|மாலை|மதியம்|இரவு/i.test(text);
    // A bare "3" at a community facility means the afternoon.
    const pm = !morning && (evening || hour >= 12 || (hour >= 1 && hour <= 6));
    if (hour > 12) hour -= 12;
    parts.push(`at ${hour || 12}:${time[2] || '00'} ${pm ? 'pm' : 'am'}`);
  } else if (/evening|maalai|மாலை/i.test(text)) parts.push('evening');
  else if (/morning|kaalai|காலை/i.test(text)) parts.push('morning');
  return parts.join(' ');
}

/** The fill-in form for a complaint that has no details yet, or null when the reply needs none. */
export function complaintFormFor(result) {
  const state = result?.conversationState;
  const starting = ['complaint_create', 'maintenance_create'].includes(state?.activeIntent)
    && result.status === 'clarification' && !result.data?.proposalReady && !result.data?.complaintTemplate;
  if (!starting) return null;
  const known = state.collectedDetails || {};
  return {
    title: known.title || '',
    category: known.category || 'Plumbing',
    priority: known.priority || 'Medium',
    location: known.location || '',
    description: known.description || '',
    attachments: [],
    allowCustomCategory: true,
    maxPhotos: 5,
  };
}

/** Passes what the person asked for to the booking form, so it opens already filled. */
export function applyBookingRequest(template, collected = {}) {
  if (!template) return template;
  if (collected.slotTime) template.requestedTime = collected.slotTime;
  if (Number(collected.headcount) > 0) template.requestedHeadcount = Number(collected.headcount);
  return template;
}

export function rephraseQuery(message) {
  const text = String(message || '').trim();
  const booking = normalizeBooking(text);
  if (booking) return booking;
  const rule = REPHRASINGS.find(([pattern]) => pattern.test(text));
  return rule ? rule[1] : message;
}

const ASKING_HOW = /\bhow (?:do|can|to|should)\b|\bwhere (?:can|do|is|are|to)\b|\bsteps? (?:to|for)\b|எப்படி|எங்கே|\beppadi\b|\benga\b/i;

// `route` is the screen that must be among the user's authorised features; `open` is where the button goes.
const GUIDES = [
  {
    about: /pass|visitor|guest|பாஸ்|விருந்தினர்/i, route: '/(resident)/visitor',
    see: /see|view|find|check|my pass|where|எங்கே|\benga\b/i,
    seeGuide: { open: '/(resident)/visitor/passes', label: 'View My Passes', steps: ['Open My Passes.', 'Tap a pass to see its code and QR.', 'Share the code with your visitor to show at the gate.'] },
    createGuide: { open: '/(resident)/visitor', label: 'Open Visitors', steps: ['Type "create a pass" here.', 'Choose guest, cab, delivery or service and fill the form.', 'The pass is issued at once. Tap "View Pass" to share it.'] },
  },
  {
    about: /book|amenit|gym|pool|court|hall|clubhouse|புக்/i, route: '/(resident)/amenities/discover',
    see: /my booking|see|view|check|status/i,
    seeGuide: { open: '/(resident)/amenities/my-bookings', label: 'My Bookings', steps: ['Open My Bookings.', 'Tap a booking to see its date, slot and payment status.'] },
    createGuide: { open: '/(resident)/amenities/discover', label: 'Discover Amenities', steps: ['Type "book amenity" here and pick a card.', 'Choose the date, slot and number of people.', 'Pay by wallet or online on the payment page.'] },
  },
  {
    about: /complaint|ticket|issue|repair|புகார்/i, route: '/(resident)/complaints/raise-ticket',
    see: /status|see|view|check|track|my/i,
    seeGuide: { open: '/(resident)/complaints/my-tickets', label: 'My Tickets', steps: ['Open My Tickets.', 'Tap a ticket to see its status and updates.'] },
    createGuide: { open: '/(resident)/complaints/raise-ticket', label: 'Raise Ticket', steps: ['Type "raise complaint" here, or open Raise Ticket.', 'Say where the problem is and what happened.', 'Track it under My Tickets.'] },
  },
  {
    about: /bill|due|invoice|maintenance fee|pay/i, route: '/(resident)/billing/my-dues',
    createGuide: { open: '/(resident)/billing/my-dues', label: 'My Dues', steps: ['Open My Dues.', 'Choose the invoice.', 'Pay by wallet or online.'] },
  },
  {
    about: /wallet|top ?up|recharge/i, route: '/(resident)/billing/wallet',
    createGuide: { open: '/(resident)/billing/wallet', label: 'My Wallet', steps: ['Open My Wallet to see your balance and history.', 'Tap top up to add money.'] },
  },
];

const hasScreen = (features, route) => (features || []).some((f) => f.route === route);

const reply = (message, open, label) => ({
  message,
  reply: message,
  actions: open ? [{ type: 'navigation', label, title: label, route: open, targetName: label }] : [],
  data: null,
  status: 'success',
});

/** Returns a ready reply for a how/where question, or null to let the assistant handle it. */
export function answerHowTo(message, authorizedFeatures) {
  const text = String(message || '');
  if (!ASKING_HOW.test(text)) return null;
  const topic = GUIDES.find((g) => g.about.test(text));
  if (!topic || !hasScreen(authorizedFeatures, topic.route)) return null;
  const guide = topic.seeGuide && topic.see.test(text) && !/how (?:do|can|to)[^?]*\b(?:create|make|raise|book a|book the)\b/i.test(text)
    ? topic.seeGuide
    : topic.createGuide;
  return reply(guide.steps.map((s, i) => `${i + 1}. ${s}`).join('\n'), guide.open, guide.label);
}

const INTENT_SCREENS = {
  wallet_balance: '/(resident)/billing/wallet',
  wallet_transactions: '/(resident)/billing/wallet',
  resident_dues: '/(resident)/billing/my-dues',
  complaints_helpdesk: '/(resident)/complaints/my-tickets',
  my_bookings: '/(resident)/amenities/my-bookings',
  visitor_management: '/(resident)/visitor',
};

/** Said instead of the generic greeting when the question was understood but its data could not be loaded. */
export function unavailableReply(intent, authorizedFeatures) {
  const route = INTENT_SCREENS[intent];
  if (!route) return null;
  const feature = (authorizedFeatures || []).find((f) => f.route === route);
  if (!feature) return null;
  return reply(`I couldn't load that just now. You can check it on the ${feature.name} screen, or ask me again in a moment.`, route, feature.name);
}

// Words that ask for something to be done. These keep their form or confirmation card.
const COMMAND = /^(?:please |pls )?(?:book|create|make|raise|register|add|pay|cancel|reopen|open|go to|show me the form)\b|\b(?:can|could|will) you (?:book|create|raise|cancel)\b|\bi (?:want|need) (?:to )?(?:book|create|raise|a pass)\b|(?:pannunga|pannu|pannanum|venum|vendum|podu|பண்ணுங்க|வேண்டும்|வேணும்|போடு)/i;
const QUESTION = /\?\s*$|^(?:what|when|why|who|which|how|is|are|does|do|did|has|have|was|will|any|can i|could i|should i|tell me)\b|\b(?:enna|eppo|eppadi|evlo|evalo|enga|yaaru|yen|irukka|iruka|mudiyuma)\b|என்ன|எப்போ|எப்படி|எவ்வளவு|எங்கே|எங்க|யார்|ஏன்|இருக்கா|இருக்கிறதா|முடியுமா/i;

/** A question to be answered in words, not a request to fill in a form. */
export const isQuestion = (message) => {
  const text = String(message || '').trim();
  return QUESTION.test(text) && !COMMAND.test(text);
};

// Admin changes the assistant cannot make itself: send the admin to the screen that can.
const ADMIN_SCREENS = [
  [/\binvite\b.*\b(?:resident|tenant|owner|member|user|family|admin|staff)\b|\binvite\b.*@\S+\.\w|\b(?:add|create|onboard|deactivate|activate|disable|enable|remove|delete|block|unblock|suspend)\s+(?:(?:a|an|the|new|custom) )*(?:user|resident|tenant|owner|member)s?\b/i,
    '/(resident)/admin/users', 'User Management', 'I can\'t add, invite or change users from chat. You can do it in User Management.'],
  [/\b(?:add|create|edit|rename|delete|remove|assign)\s+(?:(?:a|an|the|new|custom) )*(?:unit|villa|flat|house)s?\b|\bassign\b.*\bto (?:unit|villa|flat)\b/i,
    '/(resident)/admin/villas', 'Unit Management', 'I can\'t add or change units from chat. You can do it in Unit Management.'],
  [/\b(?:add|create|edit|rename|delete|remove|change|update)\s+(?:(?:a|an|the|new|custom) )*(?:custom )?roles?\b|\b(?:give|grant|revoke|remove)\b.*\bpermissions?\b/i,
    '/(resident)/admin/role-builder', 'Role Builder', 'I can\'t create or change roles from chat. You can do it in the Role Builder.'],
];

/** A ready reply for an admin change made on its own screen, or null. Only offered to those who can open it. */
// Seeing a screen is not the same as being allowed to change things on it.
const CHANGE_PERMISSIONS = {
  '/(resident)/admin/users': ['users:create', 'users:update', 'users:delete', 'users:manage'],
  '/(resident)/admin/villas': ['villas:create', 'villas:update', 'villas:delete', 'villas:manage'],
  '/(resident)/admin/role-builder': ['roles:create', 'roles:update', 'roles:delete', 'roles:manage'],
};

export function answerAdminRequest(message, authorizedFeatures, permissions = null) {
  const text = String(message || '');
  const match = ADMIN_SCREENS.find(([pattern]) => pattern.test(text));
  if (!match) return null;
  const granted = Array.isArray(permissions) ? permissions : null;
  const canChange = !granted || granted.includes('*') || CHANGE_PERMISSIONS[match[1]].some((p) => granted.includes(p));
  if (!hasScreen(authorizedFeatures, match[1]) || !canChange) {
    return reply(`You don't have permission to do that. Please ask your community admin.`, null, null);
  }
  return reply(match[3], match[1], `Open ${match[2]}`);
}
