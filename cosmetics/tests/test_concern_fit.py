from cosmetics import concern_fit as cf, scoring


def test_acne_named_product_cannot_enter_antiaging():
    declared = cf.name_concerns("BANOBAGI Vita Genic Jelly Mask Acne 26ml")
    assert declared == {"acne"}
    allowed = cf.allowed_concerns(declared, "BANOBAGI Vita Genic Jelly Mask Acne 26ml")
    assert "antiaging" not in allowed and "whitening" not in allowed
    assert {"pores", "oilcontrol"} <= allowed  # oily-skin trio stays together


def test_rinse_off_kept_out_of_leave_on_concerns_unless_named():
    assert "antiaging" not in cf.allowed_concerns(set(), "The Original Charcoal Peel Off Mask 5g")
    named = "Neutrogena Deep Clean Brightening Foaming Cleanser 100g"
    assert "whitening" in cf.allowed_concerns(cf.name_concerns(named), named)


def test_dark_spot_is_whitening_not_acne():
    assert cf.name_concerns("SKINTIFIC Symwhite 377 Dark Spot Serum 20ml") == {"whitening"}


def test_retinol_filter_needs_a_real_retinoid():
    snail = ["Aqua", "Glycerin", "Phenoxyethanol", "Retinyl Palmitate", "Tocopherol"]
    assert "retinol" not in cf.ingredient_filters("Smooto Aloe-E Snail Bright Gel 50ml", snail)
    assert "retinol" in cf.ingredient_filters("X Retinol Night Cream", snail)  # named for it
    real = ["Aqua", "Glycerin", "Phenoxyethanol", "Retinol"]
    assert "retinol" in cf.ingredient_filters("X Night Cream", real)


def test_vitamin_c_filter_ignores_trace_vitamin_c():
    trace = ["Water", "Niacinamide", "Glycerin", "Disodium EDTA", "Biotin", "Ascorbic Acid"]
    assert "vitamin-c" not in cf.ingredient_filters("Jelly Mask Acne", trace)
    high = ["Water", "Ascorbic Acid", "Glycerin", "Phenoxyethanol"]
    assert "vitamin-c" in cf.ingredient_filters("Bright Serum", high)


def test_salicylate_uv_filter_is_not_salicylic_acid():
    sunscreen = ["Aqua", "Ethylhexyl Salicylate", "Phenoxyethanol"]
    assert "salicylic-acid" not in cf.ingredient_filters("Sunscreen", sunscreen)


def test_size_variants_share_a_key_but_different_products_do_not():
    a = cf.variant_key("Srichand", "Srichand Sunlution Acne Care Sunscreen SPF50+ PA++++ 40ml")
    b = cf.variant_key("Srichand", "Srichand Sunlution Acne Care Sunscreen SPF50+ PA++++ 7ml sachet")
    assert a == b
    assert cf.variant_key("LRP", "La Roche Posay Effaclar DUO+M 40ml") != \
        cf.variant_key("LRP", "La Roche Posay Effaclar Serum 30ml")


def test_trace_actives_no_longer_sum_to_full_marks():
    def a(inci, eff, pos):
        return {"inci": inci, "concern_efficacy": {"antiaging": eff}, "safety_flags": [], "position": pos}
    # four modest antiaging actives all listed after the 1% line (index 3)
    trace = [a("Ascorbic Acid", 3, 20), a("Tocopherol", 2, 21), a("Niacinamide", 2, 22),
             a("Ascorbyl Glucoside", 2, 23)]
    assert scoring.ingredient_score(trace, "antiaging", one_pct_line=3) < 80
    # without position information the old behaviour would have saturated
    assert scoring.ingredient_score(trace, "antiaging") > scoring.ingredient_score(
        trace, "antiaging", one_pct_line=3)


def test_oral_dose_is_attributed_to_the_named_active():
    zinc = {"inci": "Zinc", "concern_efficacy": {"acne": 2, "oilcontrol": 1},
            "reference_dose_mg": 15.0, "safety_flags": []}
    vitc = {"inci": "Ascorbic Acid", "concern_efficacy": {"acne": 1, "whitening": 3},
            "reference_dose_mg": 500.0, "safety_flags": []}
    # "Vitamin C 1000mg Plus Zinc": 1000mg is vitamin C, so no acne score from zinc
    assert scoring.oral_ingredient_score([vitc, zinc], "acne", 1000.0, "Ascorbic Acid") == 0.0
    assert scoring.oral_ingredient_score([vitc, zinc], "whitening", 1000.0, "Ascorbic Acid") > 80
    # dose that belongs to no recognised active scores nothing
    assert scoring.oral_ingredient_score([zinc], "acne", 1000.0, "") == 0.0
