// Rule-based matching of complaints that are probably about the same problem (no external AI call).

// Complaints in these categories are often about a particular neighbour, so they are never shown to others.
export const PRIVATE_CATEGORIES = ['Noise', 'Security'];

const STOPWORDS = new Set(('a an the is are was be been to of in on at my our your his her its their and or for from with ' +
  'not no it this that there here has have had since very please issue problem complaint request working work need ' +
  'flat villa house block near').split(' '));

const SYNONYMS = {
  leaking: 'leak', leakage: 'leak', leaks: 'leak', seepage: 'leak', dripping: 'leak',
  pipes: 'pipe', pipeline: 'pipe', taps: 'tap', lights: 'light', lighting: 'light', bulb: 'light',
  elevator: 'lift', broken: 'broke', damaged: 'broke', blocked: 'block', clogged: 'block', blockage: 'block',
  electricity: 'power', current: 'power',
};

export function tokenize(text = '') {
  const words = String(text).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map((w) => SYNONYMS[w] || w);
  return new Set(words);
}

/** 0..1: how much of the shorter text's vocabulary appears in the other. */
export function similarityScore(a, b) {
  const x = tokenize(a);
  const y = tokenize(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const word of x) if (y.has(word)) shared += 1;
  return shared / Math.min(x.size, y.size);
}

export const MATCH_THRESHOLD = 0.5;

export const isSimilar = (a, b) =>
  a.category === b.category && similarityScore(a.title, b.title) >= MATCH_THRESHOLD;

/** Groups complaints about the same problem. Only groups with two or more reports are returned. */
export function clusterComplaints(complaints = []) {
  const groups = [];
  for (const complaint of complaints) {
    const group = groups.find((g) => isSimilar(g[0], complaint));
    if (group) group.push(complaint);
    else groups.push([complaint]);
  }
  return groups
    .map((items) => {
      const people = new Set();
      for (const c of items) {
        people.add(String(c.residentId));
        for (const m of c.meToo || []) people.add(String(m.userId));
      }
      return {
        category: items[0].category,
        title: items[0].title,
        affectedCount: people.size,
        complaints: items.map((c) => ({ id: String(c._id), complaintNumber: c.complaintNumber, title: c.title, status: c.status })),
        likelyCommonCause: people.size >= 3,
      };
    })
    .filter((g) => g.affectedCount >= 2)
    .sort((a, b) => b.affectedCount - a.affectedCount);
}
