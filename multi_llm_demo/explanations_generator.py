import os
import json
import logging
import random
import re
from typing import Any, Dict, Mapping, Optional, Sequence, Union

from dotenv import load_dotenv
from openai import OpenAI
import anthropic

try:
    import prompts as _default_prompts
except ImportError:  # backward-compat with older filename
    import prompts_1 as _default_prompts

logger = logging.getLogger("explanation_generator")

RowLike = Union[Mapping[str, Any], Any]  # dict-like or pandas Series-like


class ExplanationGenerator:
    """Generate explanations for recommendations using any of several LLM providers.

    Provider is inferred from the model name (or set explicitly via ``provider``):
      - ``claude*``  -> Anthropic
      - ``gpt*/o1*/o3*/o4*`` -> OpenAI
      - ``gemini*`` -> Google Gemini
      - ``llama*/qwen*/mistral*/...`` or ``local/``,``ollama/`` prefix -> local
        OpenAI-compatible server (Ollama, vLLM, LM Studio, ...).
    The prompt is identical across providers; only the transport differs.
    """

    def __init__(
        self,
        model: str = "gpt-5.2",
        max_tokens: int = 100,
        prompts=None,
        provider: Optional[str] = None,
        feature_labels: Optional[Dict[str, str]] = None,
    ):
        load_dotenv()
        self.model = model
        self.max_tokens = max_tokens
        self.provider = (provider or self._infer_provider(model)).lower()
        self._clients: Dict[str, Any] = {}   # provider -> client, created lazily
        p = prompts if prompts is not None else _default_prompts
        self.generic_prompt    = p.GENERIC_EXPLANATION_PROMPT
        self.neutral_prompt    = p.SUSTAINABLE_EXPLANATION_NEUTRAL_PROMPT
        self.mechanism_prompt  = p.SUSTAINABLE_EXPLANATION_MECHANISM_PROMPT
        self.feature_labels = feature_labels or {}
        self._prompts_module_name = getattr(p, "__name__", repr(p))

    # -- Provider routing ---------------------------------------------------
    @staticmethod
    def _infer_provider(model: str) -> str:
        m = (model or "").lower()
        if m.startswith("claude"):
            return "anthropic"
        if m.startswith("gemini"):
            return "gemini"
        if m.startswith(("gpt", "o1", "o3", "o4", "chatgpt", "text-")):
            return "openai"
        if m.startswith(("llama", "qwen", "mistral", "mixtral", "gemma",
                         "phi", "deepseek", "local/", "ollama/")):
            return "local"
        return "openai"  # sensible default

    def _api_model(self) -> str:
        # allow "ollama/qwen2.5" or "local/llama3.1" style names
        if "/" in self.model and self.model.split("/", 1)[0] in ("local", "ollama"):
            return self.model.split("/", 1)[1]
        return self.model

    def _openai_client(self):
        if "openai" not in self._clients:
            self._clients["openai"] = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        return self._clients["openai"]

    def _anthropic_client(self):
        if "anthropic" not in self._clients:
            self._clients["anthropic"] = anthropic.Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
        return self._clients["anthropic"]

    def _gemini_client(self):
        if "gemini" not in self._clients:
            from google import genai
            self._clients["gemini"] = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        return self._clients["gemini"]

    def _local_client(self):
        # Any OpenAI-compatible local server (Ollama default endpoint shown).
        if "local" not in self._clients:
            self._clients["local"] = OpenAI(
                base_url=os.getenv("LOCAL_LLM_BASE_URL", "http://localhost:11434/v1"),
                api_key=os.getenv("LOCAL_LLM_API_KEY", "ollama"),
            )
        return self._clients["local"]

    def _extract_text_openai(self, response) -> str:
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
        sustainability_attribute_key: str = "sustainability_attribute",
        mechanism: Optional[str] = None,
        mechanism_description: Optional[str] = None,
    ) -> str:
        """
        Build an explanation prompt.
        """

        r = self._row_to_dict(row)

        sig_feats = r.get(signature_feature_key, [])
        if isinstance(sig_feats, list):
            random.shuffle(sig_feats)
        overlapping_features_str = self._format_features(sig_feats)

        item_attributes = ", ".join(
            f"{f}: {r.get(f)}" for f in product_features if f in r
        )

        user_preferences =  ", ".join(f"{k}: {v}" for k, v in user_preferences.items())


        is_sustainable = r.get(sustainable_set_key) == sustainable_set_value
        sustainability_attr = r.get(sustainability_attribute_key, None)

        logger.debug(
            "build_prompt | style=%s | is_sustainable=%s | sustainability_attr=%r | overlapping=%r",
            sustainable_prompt_style, is_sustainable, sustainability_attr, overlapping_features_str,
        )

        if is_sustainable and sustainability_attr:
            if sustainable_prompt_style == "mechanism": # and mechanism_description:
                return self.mechanism_prompt.format(
                    item_domain=item_domain,
                    user_preferences=user_preferences,
                    item_attributes=item_attributes,
                    overlapping_feature_categories=overlapping_features_str,
                    sustainability_attribute=str(sustainability_attr),
                    mechanism=mechanism,
                    mechanism_description=mechanism_description,
                )
            elif sustainable_prompt_style == "neutral":
                return self.neutral_prompt.format(
                    item_domain=item_domain,
                    user_preferences=user_preferences,
                    item_attributes=item_attributes,
                    overlapping_feature_categories=overlapping_features_str,
                    sustainability_attribute=str(sustainability_attr),
                )
            # generic (or any unknown style) falls through to generic template below
        else:
            logger.warning(
                "build_prompt | item is NOT sustainable or has no sustainability_attr "
                "(is_sustainable=%s, sustainability_attr=%r) — using generic template for style=%s",
                is_sustainable, sustainability_attr, sustainable_prompt_style,
            )

        # Fallback: generic template (also used when item is not sustainable)
        return self.generic_prompt.format(
            item_domain=item_domain,
            user_preferences=user_preferences,
            item_attributes=item_attributes,
            overlapping_feature_categories=overlapping_features_str,
        )

            

    def generate(self, prompt: str) -> str:
        """Generate explanation text using the configured provider
        (anthropic | openai | gemini | local)."""
        logger.debug("generate | model=%s | provider=%s | PROMPT SENT:\n%s",
                     self.model, self.provider, prompt)
        system = "You write faithful recommendation explanations."

        if self.provider == "anthropic":
            resp = self._anthropic_client().messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                system=system,
                messages=[{"role": "user", "content": prompt}],
            )
            raw = resp.content[0].text.strip()

        elif self.provider == "gemini":
            from google.genai import types
            # Gemini 2.5 models "think" by default: thinking consumes the output-token
            # budget (which truncates short answers) and adds a non-text reasoning part.
            # Disable thinking for this short two-sentence task.
            cfg_kwargs = dict(system_instruction=system,
                              max_output_tokens=max(self.max_tokens, 256))
            try:
                cfg_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
            except Exception:
                pass
            resp = self._gemini_client().models.generate_content(
                model=self.model, contents=prompt,
                config=types.GenerateContentConfig(**cfg_kwargs),
            )
            # Read text from the parts (never resp.text) -> no non-text-parts warning
            texts = []
            cands = getattr(resp, "candidates", None) or []
            if cands and getattr(cands[0], "content", None) and cands[0].content.parts:
                texts = [p.text for p in cands[0].content.parts if getattr(p, "text", None)]
            raw = "".join(texts).strip()

        elif self.provider == "local":
            resp = self._local_client().chat.completions.create(
                model=self._api_model(),
                messages=[
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
                max_tokens=self.max_tokens,
            )
            raw = (resp.choices[0].message.content or "").strip()

        else:  # openai
            resp = self._openai_client().responses.create(
                model=self.model,
                instructions=system,
                input=prompt,
                text={"format": {"type": "text"}},
                max_output_tokens=self.max_tokens,
            )
            raw = self._extract_text_openai(resp).strip()

        logger.debug("generate | model=%s | RAW RESPONSE:\n%s", self.model, raw)
        return raw

    def explain_recommendation(
        self,
        row: RowLike,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        *,
        item_domain: str = "product",
        sustainable_prompt_style: str = "generic",  # "generic" | "neutral" | "mechanism"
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
            **build_prompt_kwargs,
        )
        return self.generate(prompt)

    def explain_recommendations(
        self,
        df,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        *,
        item_domain: str = "product",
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
        - item_domain: domain label (e.g. "coffee")
        """
        df[prompt_col] = df.apply(
            lambda r: self.build_prompt(
                r,
                user_preferences,
                product_features,
                item_domain=item_domain,
                sustainable_prompt_style=sustainable_prompt_style,
                **build_prompt_kwargs,
            ),
            axis=1,
        )
        df[explanation_col] = df[prompt_col].apply(self.generate)
        return df


    def generate_all_explanations(
        self,
        row: RowLike,
        user_preferences: Dict[str, Any],
        product_features: Sequence[str],
        *,
        item_domain: str = "product",
        mechanisms: Optional[Sequence[Dict[str, str]]] = None,
        **build_prompt_kwargs: Any,
    ) -> tuple:
        """
        Generate all explanation variants. Returns (explanations, prompts) — two dicts
        with the same keys so the stored prompt is exactly what was sent to the model.
        """
        results: Dict[str, str] = {}
        prompts: Dict[str, str] = {}

        prompt_module = getattr(self, "_prompts_module_name", "unknown")
        logger.info(
            "=== generate_all_explanations START | model=%s | prompt_module=%s ===",
            self.model, prompt_module,
        )

        # 1. Generic
        logger.info("--- [%s] variant=generic ---", self.model)
        p = self.build_prompt(
            row, user_preferences, product_features,
            item_domain=item_domain,
            sustainable_prompt_style="generic",
            **build_prompt_kwargs,
        )
        prompts["generic"] = p
        results["generic"] = self.generate(p)
        logger.info("[%s] generic EXPLANATION: %s", self.model, results["generic"])

        # 2. Neutral sustainability
        logger.info("--- [%s] variant=neutral ---", self.model)
        p = self.build_prompt(
            row, user_preferences, product_features,
            item_domain=item_domain,
            sustainable_prompt_style="neutral",
            **build_prompt_kwargs,
        )
        prompts["neutral"] = p
        results["neutral"] = self.generate(p)
        logger.info("[%s] neutral EXPLANATION: %s", self.model, results["neutral"])

        # 3. Mechanism variants
        for mech in (mechanisms or []):
            key = mech.get("key") or mech.get("mechanism", "mechanism")
            logger.info("--- [%s] variant=mechanism_%s ---", self.model, key)
            p = self.build_prompt(
                row, user_preferences, product_features,
                item_domain=item_domain,
                sustainable_prompt_style="mechanism",
                mechanism=mech.get("mechanism"),
                mechanism_description=mech.get("description"),
                **build_prompt_kwargs,
            )
            prompts[f"mechanism_{key}"] = p
            results[f"mechanism_{key}"] = self.generate(p)
            logger.info("[%s] mechanism_%s EXPLANATION: %s", self.model, key, results[f"mechanism_{key}"])

        logger.info(
            "=== generate_all_explanations END | model=%s | variants_generated=%s ===",
            self.model, list(results.keys()),
        )
        return results, prompts
