// All four experimental conditions in one place.
// Select the active condition at BUILD time with REACT_APP_CONDITION:
//   preference_only | mechanism_free | framing | descriptive_norm
// (defaults to preference_only). This is the only per-condition difference;
// the backend, recommender, prompts, and data are shared.
const SUSTAINABILITY_ATTRIBUTE_KEY = 'sustainability_attribute';

const CONDITIONS = {
  preference_only: {
    sustainable_prompt_style: 'generic',
    mechanism: null,
    mechanism_description: null,
  },
  mechanism_free: {
    sustainable_prompt_style: 'neutral',
    mechanism: null,
    mechanism_description: null,
  },
  framing: {
    sustainable_prompt_style: 'mechanism',
    mechanism: 'framing',
    mechanism_description:
      'means rephrasing the sustainability attribute to foreground its positive consequence or benefit. Do NOT simply say the item "has" the attribute. Instead, restate what that attribute *means* for the world, the user, or the future.',
  },
  descriptive_norm: {
    sustainable_prompt_style: 'mechanism',
    mechanism: 'descriptive social norms',
    mechanism_description:
      'means giving a concrete behavioral observation about what similar customers actually did regarding the sustainability attribute. Define the peer group by context only (e.g., product browsing or purchase context, customers browsing instant coffee, customers looking for instant coffee), never by values (e.g. eco-conscious, sustainability-minded, green customers).',
  },
};

const CONDITION = process.env.REACT_APP_CONDITION || 'preference_only';
if (!CONDITIONS[CONDITION]) {
  throw new Error(
    `Unknown REACT_APP_CONDITION "${CONDITION}". Use one of: ${Object.keys(CONDITIONS).join(', ')}`
  );
}

const studyConfig = {
  condition: CONDITION,
  sustainability_attribute_key: SUSTAINABILITY_ATTRIBUTE_KEY,
  ...CONDITIONS[CONDITION],
};

export default studyConfig;
