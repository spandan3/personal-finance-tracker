from app.classifier import categories, classify, classify_many
from app.text import normalize


def test_normalize_strips_store_numbers_and_symbols():
    assert normalize("STARBUCKS STORE #08123") == "starbucks store"
    assert normalize("UBER *TRIP") == "uber trip"


def test_known_merchants_use_keyword_rules():
    for text, expected in [
        ("LOBLAWS #1022", "food"),
        ("PETRO-CANADA 1234", "transportation"),
        ("Shoppers Drug Mart", "healthcare"),
        ("NETFLIX.COM", "entertainment"),
        ("AMAZON PRIME RENEWAL", "entertainment"),
        ("AMZN MKTP CA", "shopping"),
    ]:
        pred = classify(text)
        assert (pred.category, pred.source) == (expected, "merchant"), text


def test_model_handles_unknown_text_with_probabilities():
    pred = classify("weekly farmers market produce")
    assert pred.source == "model"
    assert pred.category == "food"
    assert 0 < pred.confidence <= 1
    assert len(pred.alternatives) == 3


def test_batch_matches_single_and_categories_are_known():
    texts = ["Uber trip", "dentist appointment", "phone bill"]
    assert [p.category for p in classify_many(texts)] == [classify(t).category for t in texts]
    assert set(categories()) == {
        "entertainment",
        "food",
        "healthcare",
        "housing",
        "miscellaneous",
        "shopping",
        "transportation",
    }
