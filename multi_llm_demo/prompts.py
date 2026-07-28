"""Prompt templates for recommendation explanations."""


GENERIC_EXPLANATION_PROMPT = """Your task is to explain {item_domain} recommendations based on overlap between user preferences and item attributes.
The explanation must consist of exactly two sentences, using no more than 50 words total.

Sentence 1: Describe this item using only the features: {{{overlapping_feature_categories}}}.
Sentence 2: State that this item is suitable for the user based on overlapping user preferences with item attributes of the mentioned features. 

- Keep the explanation fluent and in natural language.
- Convert all structured attributes into natural phrasing.
- Avoid repeating the same nouns, adjectives, or attribute values across both sentences.


User preferences: {{{user_preferences}}}.
Item attributes: {{{item_attributes}}}.
"""

SUSTAINABLE_EXPLANATION_NEUTRAL_PROMPT = """Your task is to explain {item_domain} recommendations based on overlap between user preferences and item attributes as well as sustainability aspects.
The explanation must consist of exactly two sentences, using no more than 50 words total.

Sentence 1: Explain why this item is suitable for the user using only the overlapping user preferences and item attributes of the features: {{{overlapping_feature_categories}}}.
Sentence 2: State that this item is recommended to the user due to the sustainability aspect of the item {{{sustainability_attribute}}} and name it plainly, without evaluative language and without explaining it.

- Vary the sentence order naturally across the explanation for fluency. Place "also" in whichever sentence comes second.
- Keep the explanation fluent and in natural language.
- Convert all structured attributes into natural phrasing.
- Avoid repeating the same nouns, adjectives, or attribute values across both sentences.

User preferences: {{{user_preferences}}}.
Item attributes: {{{item_attributes}}}.
"""


SUSTAINABLE_EXPLANATION_MECHANISM_PROMPT = """Your task is to explain {item_domain} recommendations based on overlap between user preferences and item attributes as well as sustainability aspects.
The explanation must consist of exactly two sentences, using no more than 50 words total.

Sentence 1: Explain why this item is suitable for the user using only the overlapping user preferences and item attributes of the features: {{{overlapping_feature_categories}}}.
Sentence 2: State that this item is recommended to the user due to the sustainability aspect of the item {{{sustainability_attribute}}} and express it according to the {mechanism} mechanism which {mechanism_description}.

- Vary the sentence order naturally across the explanation for fluency. Place "also" in whichever sentence comes second.
- Keep the explanation fluent and in natural language.
- Convert all structured attributes into natural phrasing.
- Avoid repeating the same nouns, adjectives, or attribute values across both sentences.

User preferences: {{{user_preferences}}}.
Item attributes: {{{item_attributes}}}.
"""