from backend.app.money.amounts import line_amount, tax_cents, totals


def test_three_lines_add_up_with_the_tax():
    # The invoices intent's example: 2 x $3.00, 1 x $2.50 and 1 x $1.60 at 5%.
    assert totals([(2, 300), (1, 250), (1, 160)], 5_000) == {
        "amounts": [600, 250, 160],
        "subtotal_cents": 1010,
        "tax_cents": 51,
        "total_cents": 1061,
    }


def test_half_a_cent_rounds_up_and_less_rounds_down():
    assert tax_cents(1010, 5_000) == 51  # 50.5 cents
    assert tax_cents(1009, 5_000) == 50  # 50.45 cents


def test_a_rate_with_three_decimals():
    # $100.00 at 8.875% is $8.875, which rounds up to $8.88.
    assert tax_cents(10_000, 8_875) == 888


def test_no_tax_and_no_lines():
    assert tax_cents(12_345, 0) == 0
    assert totals([], 5_000) == {"amounts": [], "subtotal_cents": 0, "tax_cents": 0, "total_cents": 0}


def test_a_line_is_its_quantity_times_its_price():
    assert line_amount(3, 4950) == 14_850
