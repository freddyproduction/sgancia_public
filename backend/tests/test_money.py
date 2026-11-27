from decimal import Decimal
import pytest
from hypothesis import given, strategies as st
from app.money import calculate, minor, allocate, decimal_amount, convert_minor, threshold_minor


@pytest.mark.parametrize('expression,expected', [('12,50 + 8,90 + 4,20',2560), ('(10+5)*2',3000), ('100 * 20%',2000), ('1/3',33), ('0.005',1), ('-1,005',-101)])
def test_calculator(expression, expected):
    assert minor(expression) == expected


@pytest.mark.parametrize('expression', ['__import__("os")', '1/0', '2**4', '(1+2', '1..2', 'NaN', '9'*301, '2(3)', ''])
def test_unsafe_and_invalid(expression):
    with pytest.raises(ValueError): calculate(expression)


def test_rounding_stable():
    assert allocate(100, {'c':'1','a':'1','b':'1'}) == {'c':33,'a':34,'b':33}


@given(st.integers(1,10**12), st.lists(st.integers(0,100000), min_size=1, max_size=50).filter(lambda v: sum(v)>0))
def test_conservation(total, values):
    weights = {str(i):str(v) for i,v in enumerate(values)}
    result = allocate(total, weights)
    assert sum(result.values()) == total
    assert all(v>=0 for v in result.values())
    assert result == allocate(total, dict(reversed(list(weights.items()))))


def test_iso_currency_minor_units_and_cross_precision_conversion():
    assert minor('12', 'JPY') == 12
    assert minor('1,234', 'KWD') == 1234
    assert minor('1,234', 'EUR') == 123
    assert decimal_amount(1234, 'KWD') == '1.234'
    assert decimal_amount(12, 'JPY') == '12'
    assert convert_minor(1234, Decimal('750'), 'KWD', 'JPY') == 926


def test_notification_threshold_is_major_unit_based_across_exponents():
    assert threshold_minor(100, 'EUR') == 100
    assert threshold_minor(100, 'JPY') == 1
    assert threshold_minor(100, 'KWD') == 1000
    assert threshold_minor(1, 'JPY') == 1
