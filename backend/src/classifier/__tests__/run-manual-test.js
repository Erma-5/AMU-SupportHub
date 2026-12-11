/**
 * Manual verification script — runs without Jest or ts-node.
 * Reproduces the classifier logic in plain JS to verify correctness.
 * Run: node src/classifier/__tests__/run-manual-test.js
 */

const HUMAN_REVIEW_THRESHOLD = 0.65;

const RULE_SETS = [
  { category: 'Electrical',       priority: 'HIGH',    weight: 3, keywords: ['power', 'electric', 'electricity', 'wiring', 'outlet', 'socket', 'light', 'lighting', 'bulb', 'generator', 'short circuit', 'trip'] },
  { category: 'Electrical',       priority: 'CRITICAL', weight: 4, keywords: ['no power', 'blackout', 'power outage', 'fire', 'sparks', 'burning', 'smoke', 'electrocution', 'shock'] },
  { category: 'Plumbing / Water', priority: 'HIGH',    weight: 3, keywords: ['pipe', 'water', 'leak', 'plumbing', 'tap', 'toilet', 'flush', 'drain', 'flood', 'sewage', 'wet', 'dripping'] },
  { category: 'Plumbing / Water', priority: 'CRITICAL', weight: 4, keywords: ['burst pipe', 'flooding', 'sewage overflow', 'no water', 'water cut'] },
  { category: 'ICT / Network',    priority: 'HIGH',    weight: 3, keywords: ['internet', 'network', 'wifi', 'wi-fi', 'connection', 'router', 'switch', 'ethernet', 'cable', 'broadband', 'access point'] },
  { category: 'Security',         priority: 'CRITICAL', weight: 5, keywords: ['theft', 'stolen', 'break-in', 'intruder', 'assault', 'violence', 'emergency', 'danger', 'threat', 'suspicious'] },
  { category: 'Other',            priority: 'MEDIUM',  weight: 1, keywords: ['please fix', 'issue', 'problem', 'repair', 'maintenance'] },
];

const URGENCY_OVERRIDES = [
  { priority: 'CRITICAL', boost: 0.15, keywords: ['urgent', 'emergency', 'immediately', 'critical', 'danger', 'life-threatening', 'asap', 'today', 'now', 'burning', 'fire'] },
  { priority: 'HIGH',     boost: 0.08, keywords: ['serious', 'important', 'affecting many', 'multiple', 'everyone', 'all students', 'class disruption', 'exam'] },
];

function classify(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  const scores = new Map();

  for (const rule of RULE_SETS) {
    const matches = rule.keywords.filter(kw => text.includes(kw));
    if (!matches.length) continue;
    const score = (matches.length / rule.keywords.length) * rule.weight;
    const existing = scores.get(rule.category);
    if (!existing || score > existing.score) {
      scores.set(rule.category, { score, priority: rule.priority, weight: rule.weight });
    }
  }

  let bestCategory = 'Other', bestScore = 0, bestPriority = 'MEDIUM', confidenceBoost = 0;
  for (const [cat, data] of scores.entries()) {
    if (data.score > bestScore) { bestScore = data.score; bestCategory = cat; bestPriority = data.priority; }
  }
  for (const ov of URGENCY_OVERRIDES) {
    const hit = ov.keywords.find(kw => text.includes(kw));
    if (hit) { confidenceBoost = Math.max(confidenceBoost, ov.boost); break; }
  }

  const matchedWeight = bestScore > 0
    ? Math.max(...RULE_SETS.filter(r => r.category === bestCategory).map(r => r.weight))
    : 1;
  let confidence = Math.min(1, (bestScore / matchedWeight) + confidenceBoost);
  if (bestScore === 0) { confidence = 0.1; bestCategory = 'Other'; bestPriority = 'MEDIUM'; }

  return { suggestedCategory: bestCategory, suggestedPriority: bestPriority, confidence: +confidence.toFixed(3), requiresHumanReview: confidence < HUMAN_REVIEW_THRESHOLD };
}

let passed = 0, failed = 0;
function assert(name, condition) {
  if (condition) { console.log(`  ✓ ${name}`); passed++; }
  else { console.error(`  ✗ FAIL: ${name}`); failed++; }
}

console.log('\nLocalClassifierAdapter — manual verification\n');

const r1 = classify('Lights broken in lab', 'ceiling lights have been off for two days');
console.log('Test 1: Electrical from title/desc');
assert('category = Electrical', r1.suggestedCategory === 'Electrical');
assert('priority in [MEDIUM,HIGH,CRITICAL]', ['MEDIUM','HIGH','CRITICAL'].includes(r1.suggestedPriority));

const r2 = classify('Burning smell from socket', 'smoke coming from the electrical outlet near the window');
console.log('\nTest 2: CRITICAL electrical with fire/smoke');
assert('category = Electrical', r2.suggestedCategory === 'Electrical');
assert('priority = CRITICAL', r2.suggestedPriority === 'CRITICAL');

const r3 = classify('Water pipe leaking near computer lab', 'water is dripping from a pipe and flooding the floor');
console.log('\nTest 3: Plumbing leak');
assert('category = Plumbing / Water', r3.suggestedCategory === 'Plumbing / Water');

const r4 = classify('Laptop stolen from classroom', 'a laptop was stolen this morning');
console.log('\nTest 4: Security / theft');
assert('category = Security', r4.suggestedCategory === 'Security');
assert('priority = CRITICAL', r4.suggestedPriority === 'CRITICAL');

const r5 = classify('WiFi not working', 'students cannot connect to the internet');
console.log('\nTest 5: ICT / Network');
assert('category = ICT / Network', r5.suggestedCategory === 'ICT / Network');

const r6 = classify('aaaaa', 'bbbbb cccc');
console.log('\nTest 6: Unknown input → low confidence');
assert('category = Other', r6.suggestedCategory === 'Other');
assert('requiresHumanReview = true', r6.requiresHumanReview === true);
assert('confidence < threshold', r6.confidence < HUMAN_REVIEW_THRESHOLD);

const r7 = classify('Power outage blackout no power shock sparks smoke burning fire', 'complete power failure, electrical shock, short circuit, burning smell with sparks');
console.log('\nTest 7: High-confidence CRITICAL electrical (many keyword hits)');
assert('requiresHumanReview = false', r7.requiresHumanReview === false);
assert('confidence >= threshold', r7.confidence >= HUMAN_REVIEW_THRESHOLD);

const r8 = classify('Printer is broken urgent now critical', 'exam disruption affecting all students urgent now critical fire emergency');
console.log('\nTest 8: Urgency boost — CRITICAL keywords present');
assert('priority upgraded to HIGH or CRITICAL', ['HIGH','CRITICAL'].includes(r8.suggestedPriority));

console.log(`\n${'─'.repeat(40)}`);
console.log(`Results: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
