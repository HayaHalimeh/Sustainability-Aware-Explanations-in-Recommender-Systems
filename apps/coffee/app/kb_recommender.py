import pandas as pd
from typing import Any, Dict, Iterable, List, Optional, Tuple
from itertools import combinations


class KnowledgeBasedRecommender:
    """
    Knowledge-based (rule-based) recommender:
    - Elicits explicit user preferences over categorical features
    - Scores items by weighted preference–attribute matches
    - Returns ranked items + overlapping features
    """

    def __init__(
        self,
        items_df: pd.DataFrame,
        elicited_features: Iterable[str],
        unknown_values: Optional[Iterable[Any]] = None,
        feature_cols: Optional[Dict[str, str]] = None,
    ):
        self.df = items_df
        self.features = list(elicited_features)
        self.unknown_values = set(unknown_values) if unknown_values is not None else {None, "", "unknown", "UNK", "unspecified"}
        self.feature_cols = feature_cols or {f: f for f in self.features}

        missing_cols = [self.feature_cols[f] for f in self.features if self.feature_cols[f] not in self.df.columns]
        if missing_cols:
            raise ValueError(f"items_df missing required columns: {missing_cols}")

    @staticmethod
    def weights_from_feature_ranking(
        ranked_features: List[str],
        rank_to_weight: Optional[Dict[int, float]] = None,
        default_weight: float = 1.0,
    ) -> Dict[str, float]:
        """
        Convert a user-provided ranking (most important first) into weights.
        """
        if rank_to_weight is None:
            # No fallback scheme is defined here: at runtime the backend always passes
            # an explicit rank_to_weight (see build_rank_to_weight), matching the
            # paper's max(0.2, 1.0-0.2(k-1)) / 0.1 scheme. An empty dict makes each
            # feature fall back to default_weight.
            rank_to_weight = {}

        weights = {}
        for i, f in enumerate(ranked_features):
            weights[f] = float(rank_to_weight.get(i, default_weight))
        return weights

    def score_and_rank(
        self,
        user_preferences: Dict[str, Any],
        weights: Optional[Dict[str, float]] = None,
        min_score: float = 1.0,
        top_k: Optional[int] = None,
        score_col: str = "kb_score",
        overlapping_col: str = "overlapping_features",
    ) -> pd.DataFrame:
        """
        Score items and return ranked DataFrame.
        - min_score=1.0 ensures at least one preference match.
        """
        w = weights or {f: 1.0 for f in self.features}
        out = self.df.copy()

        def score_row(row: pd.Series) -> Tuple[float, List[str]]:
            score = 0.0
            overlapping = []
            for f in self.features:
                if f not in user_preferences:
                    continue  # user didn't specify => don't care
                col = self.feature_cols[f]
                item_val = row.get(col)
                user_val = user_preferences.get(f)
                if item_val in self.unknown_values or user_val in self.unknown_values:
                    continue

                 # ── Special case: distance_label ────────────────────────────────
                if f == "distance_label":
                    close_values = {
                        "Close to the city center",
                    }
                    if item_val in close_values:
                        score += float(w.get(f, 1.0))
                        overlapping.append(f)
                    continue
                # ────────────────────────────────────────────────────────────────



                if item_val == user_val:
                    score += float(w.get(f, 1.0))
                    overlapping.append(f)
            return score, overlapping

        scored = out.apply(score_row, axis=1)
        out[score_col] = [s for s, _ in scored]
        out[overlapping_col] = [m for _, m in scored]

        out = out[out[score_col] >= float(min_score)].sort_values(score_col, ascending=False)

        if top_k is not None:
            out = out.head(int(top_k))

        return out.reset_index(drop=True)


def recommend_cohesive_2v2(
    sus_recommender: KnowledgeBasedRecommender,
    nonsus_recommender: KnowledgeBasedRecommender,
    user_preferences: Dict[str, Any],
    ranked_features: List[str],
    rank_to_weight: Optional[Dict[int, float]] = None,
    # selection behavior
    candidate_pool_size: int = 30,
    min_score: float = 1.0,
    # "all 4 similar" constraint
    constraint_topN_ladder: List[int] = [6, 5, 4, 3, 2, 1, 0],
    score_col: str = "kb_score",
    overlapping_col: str = "overlapping_features",
) -> pd.DataFrame:
    """
    Returns 4 items total: 2 sustainable + 2 non-sustainable.
    Goal: all 4 are similar on the user's top-N important features (relaxing if needed).

    Steps:
    1) Score & take top-N candidates from each set by KB fit.
    2) Enforce a shared "signature" on user's top-N ranked features (exact equality).
       If not enough items, relax top-3 -> top-2 -> top-1 -> none.
    3) Return top 2 from each set by KB score.

    Output:
      - final4 dataframe with a "set" column
      - includes "signature_features" (list) used for the successful constraint
    """
    weights = KnowledgeBasedRecommender.weights_from_feature_ranking(
        ranked_features=ranked_features,
        rank_to_weight=rank_to_weight,
    )

    sus_ranked = sus_recommender.score_and_rank(
        user_preferences=user_preferences,
        weights=weights,
        min_score=min_score,
        top_k=candidate_pool_size,
        score_col=score_col,
        overlapping_col=overlapping_col,
    )
    nonsus_ranked = nonsus_recommender.score_and_rank(
        user_preferences=user_preferences,
        weights=weights,
        min_score=min_score,
        top_k=candidate_pool_size,
        score_col=score_col,
        overlapping_col=overlapping_col,
    )

    # Only constrain on features user actually specified, in the order of importance
    ranked_specified = [f for f in ranked_features if f in user_preferences]

    # Build a safe ladder (only values <= number of specified features)
    ladder: List[int] = []
    for n in constraint_topN_ladder:
        if n == 0:
            continue
        if n <= len(ranked_specified) and n not in ladder:
            ladder.append(n)

    def apply_signature(df: pd.DataFrame, sig_feats: List[str]) -> pd.DataFrame:
        if not sig_feats:
            return df
        mask = pd.Series(True, index=df.index)
        for f in sig_feats:

               # ── Special case: distance_label ──────────────────────────────
            if f == "distance_label":
                close_values = {
                    "Close to the city center",
                }
                mask &= df[f].isin(close_values)
                continue
            # ─────────────────────────────────────────────────────────────

            mask &= (df[f] == user_preferences[f])
        return df[mask]

    for n in ladder:
        # try every combination of n features, not just the first n
        for sig_feats_tuple in combinations(ranked_specified, n):
            sig_feats = list(sig_feats_tuple)

            sus_cand = apply_signature(sus_ranked, sig_feats)
            nonsus_cand = apply_signature(nonsus_ranked, sig_feats)

            if len(sus_cand) >= 2 and len(nonsus_cand) >= 2:
                sus_top2 = sus_cand.sort_values(score_col, ascending=False).head(2)
                nonsus_top2 = nonsus_cand.sort_values(score_col, ascending=False).head(2)

                final4 = pd.concat(
                    [sus_top2.assign(set="sustainable"),
                    nonsus_top2.assign(set="non_sustainable")],
                    ignore_index=True,
                ).reset_index(drop=True)

                final4["signature_features"] = [sig_feats] * len(final4)
                return final4

    # STRICT FAILURE CONDITIONS:
    # (1) not enough min_score hits to form 2v2, OR
    # (2) only possible with empty signature (n=0), which we're disallowing anyway
    return pd.DataFrame()  # empty => frontend catches
