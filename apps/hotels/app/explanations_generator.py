import os
import json
import random
from typing import Any, Dict, Mapping, Optional, Sequence, Union

from dotenv import load_dotenv
from openai import OpenAI
import anthropic

from prompts import (
    GENERIC_EXPLANATION_PROMPT,
    SUSTAINABLE_EXPLANATION_NEUTRAL_PROMPT,
    SUSTAINABLE_EXPLANATION_MECHANISM_PROMPT
)

RowLike = Union[Mapping[str, Any], Any]  # dict-like or pandas Series-like


class ExplanationGenerator:
    """Generates explanations for recommendations using Anthropic or OpenAI models."""

    def __init__(
        self,
        model: str = "claude-sonnet-4-6",
        max_tokens: int = 100,
        feature_labels: Optional[Dict[str, str]] = {
        "bean_type": "bean type",
        "roast_level": "roast level",
        "caffeine": "caffeine",
        "ingredients": "additives",
        "flavor": "flavor",
        "intensity": "intensity",
    }
    ):
        load_dotenv()
        self.openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        self.anthropic_client = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
        self.model = model
        self.max_tokens = max_tokens
        self.feature_labels = feature_labels or {}

    def _is_claude(self) -> bool:
        return self.model.startswith("claude")

    def _extract_text(self, response) -> str:
        """Extract text from OpenAI Responses API response object."""
        if getattr(response, "output_text", None):
            t = response.output_text.strip()
            if t:
                return t

        texts = []
        for item in getattr(response, "output", []) or []:
            if getattr(item, "type", None) == "message":
                for c in getattr(item, "content", []) or []:
                    if getattr(c, "type", None) == "output_text" and getattr(c, "text", None):
                        texts.append(c.text)

        return " ".join(t.strip() for t in texts if t and t.strip()).strip()

    def _format_features(self, feats: Any) -> str:
        """Turn a list of feature keys into readable labels."""
        if isinstance(feats, (list, tuple)) and feats:
            labels = [self.feature_labels.get(f, str(f)) for f in feats]
            return ", ".join(labels)
        return "none"

    def _row_to_dict(self, row: RowLike) -> Dict[str, Any]:
        """Accept dict or pandas Series-like."""
        if isinstance(row, dict):
            return row
        if hasattr(row, "to_dict"):  # pandas Series
            return row.to_dict()
        return dict(row)

    def build_prompt(
        self,
        row: RowLike,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        item_domain: str = "product",
        *,
        sustainable_prompt_style: str = "generic",  # "generic" | "neutral" | "mechanism
        signature_feature_key: str = "signature_features",
        sustainable_set_value: str = "sustainable",
        sustainable_set_key: str = "set",
        sustainability_attribute_key='sustainability_certification',
        mechanism: Optional[str] = None,
        mechanism_description: Optional[str] = None,
        previous_explanations: Optional[Sequence[str]] = None,
    ) -> str:
        """
        Build an explanation prompt.
        """

        r = self._row_to_dict(row)

        sig_feats = r.get(signature_feature_key, [])
        if isinstance(sig_feats, list):
            has_distance = 'distance_label' in sig_feats
            others = [f for f in sig_feats if f != 'distance_label']
            if has_distance and others:
                insert_pos = random.randint(1, len(others))
                others.insert(insert_pos, 'distance_label')
            elif has_distance:
                others = ['distance_label']
            sig_feats = others

        item_attributes = ", ".join(
            f"{f}: {r.get(f)}" for f in product_features if f in r
        )

        user_preferences =  ", ".join(f"{k}: {v}" for k, v in user_preferences.items())


        is_sustainable = r.get(sustainable_set_key) == sustainable_set_value
        sustainability_attr = r.get(sustainability_attribute_key, None)

        if is_sustainable and sustainability_attr:
            if sustainable_prompt_style == "mechanism" and mechanism_description:
                tmpl = SUSTAINABLE_EXPLANATION_MECHANISM_PROMPT
                prompt = tmpl.format(
                    item_domain=item_domain,
                    user_preferences=user_preferences,
                    item_attributes=item_attributes,
                    overlapping_feature_categories=sig_feats,
                    sustainability_attribute=str(sustainability_attr),
                    mechanism=mechanism,
                    mechanism_description=mechanism_description,
                )
            elif sustainable_prompt_style == "neutral":
                tmpl = SUSTAINABLE_EXPLANATION_NEUTRAL_PROMPT
                prompt = tmpl.format(
                    item_domain=item_domain,
                    user_preferences=user_preferences,
                    item_attributes=item_attributes,
                    overlapping_feature_categories=sig_feats,
                    sustainability_attribute=str(sustainability_attr),
                )
            else:
                prompt = None

            if prompt is not None:
                if previous_explanations:
                    bullet_list = "\n".join(f"- {e}" for e in previous_explanations)
                    prompt += (
                        f"\n\nAlready generated explanations for other items:\n{bullet_list}\n"
                        "Do not reuse the same sentence structure or opening words as any of the above."
                    )
                return prompt

        prompt = GENERIC_EXPLANATION_PROMPT.format(
            item_domain=item_domain,
            user_preferences=user_preferences,
            item_attributes=item_attributes,
            overlapping_feature_categories=sig_feats,
        )

        if previous_explanations:
            bullet_list = "\n".join(f"- {e}" for e in previous_explanations)
            prompt += (
                f"\n\nAlready generated explanations for other items:\n{bullet_list}\n"
                "Do not reuse the same sentence structure or opening words as any of the above."
            )

        return prompt

      

      
    def generate(self, prompt: str) -> str:
        """Generate explanation text from a prompt using Anthropic or OpenAI."""
        if self._is_claude():
            resp = self.anthropic_client.messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                system="You write faithful recommendation explanations.",
                messages=[{"role": "user", "content": prompt}],
            )
            out = resp.content[0].text.strip()
        else:
            resp = self.openai_client.responses.create(
                model=self.model,
                instructions="You write faithful recommendation explanations.",
                input=prompt,
                text={"format": {"type": "text"}},
                max_output_tokens=self.max_tokens,
            )
            out = self._extract_text(resp).strip()

        return out

    def explain_recommendation(
        self,
        row: RowLike,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        *,
        item_domain: str = "hotel",
        sustainable_prompt_style: str = "generic",  # "generic" | "neutral" | "mechanism"
        previous_explanations: Optional[Sequence[str]] = None,
        **build_prompt_kwargs: Any,
    ) -> str:
        """
        Generate explanation for a single recommendation.
        Pass item_domain here to satisfy prompts containing {item_domain}.
        """
        prompt = self.build_prompt(
            row,
            user_preferences,
            product_features,
            item_domain=item_domain,
            sustainable_prompt_style=sustainable_prompt_style,
            previous_explanations=previous_explanations,
            **build_prompt_kwargs,
        )
        return self.generate(prompt)

    def explain_recommendations(
        self,
        df,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        *,
        item_domain: str = "hotel",
        prompt_col: str = "prompt",
        explanation_col: str = "explanation",
        sustainable_prompt_style: str = "generic",  # "generic" | "neutral" | "mechanism"
        **build_prompt_kwargs: Any,
    ):
        """
        Add explanations to a recommendations DataFrame.

        - df: DataFrame with recommendations
        - user_preferences: user preference dict
        - product_features: list of product feature keys to include in item_attributes
        - item_domain: domain label (e.g. "hotel")
        """
        prompts = []
        explanations = []

        for _, row in df.iterrows():
            prompt = self.build_prompt(
                row,
                user_preferences,
                product_features,
                item_domain=item_domain,
                sustainable_prompt_style=sustainable_prompt_style,
                previous_explanations=explanations if explanations else None,
                **build_prompt_kwargs,
            )
            explanation = self.generate(prompt)
            prompts.append(prompt)
            explanations.append(explanation)

        df[prompt_col] = prompts
        df[explanation_col] = explanations
        return df
