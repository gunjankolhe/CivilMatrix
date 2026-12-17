from __future__ import annotations

import re
from typing import Dict
import sympy as sp
from sympy.parsing.sympy_parser import (
    parse_expr,
    standard_transformations,
    implicit_multiplication_application,
)

TRANSFORMS = standard_transformations + (implicit_multiplication_application,)

_FORBIDDEN_PATTERN = re.compile(
    r"(__|import|lambda|eval|exec|open|compile|getattr|setattr|delattr|"
    r"globals|locals|vars|dir|builtins|os\.|sys\.|subprocess|shutil)",
    re.IGNORECASE,
)

_SAFE_FUNCS: Dict[str, object] = {
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "asin": sp.asin,
    "acos": sp.acos,
    "atan": sp.atan,
    "sinh": sp.sinh,
    "cosh": sp.cosh,
    "tanh": sp.tanh,
    "exp": sp.exp,
    "log": sp.log,
    "ln": sp.log,
    "sqrt": sp.sqrt,
    "abs": sp.Abs,
    "pi": sp.pi,
    "e": sp.E,
    "E": sp.E,
}


def safe_parse_expr(expr_str: str, variables: Dict[str, sp.Symbol]) -> sp.Expr:
    """Safely parse a mathematical expression without exposing Python builtins."""
    if not isinstance(expr_str, str):
        raise ValueError("Expression must be a string.")
    cleaned = expr_str.strip()
    if not cleaned:
        raise ValueError("Expression cannot be empty.")
    if len(cleaned) > 200:
        raise ValueError("Expression exceeds maximum length of 200 characters.")
    if _FORBIDDEN_PATTERN.search(cleaned):
        raise ValueError("Expression contains forbidden tokens.")

    cleaned = cleaned.replace("^", "**")
    local_dict = {**_SAFE_FUNCS, **variables}
    return parse_expr(
        cleaned,
        local_dict=local_dict,
        global_dict={},
        transformations=TRANSFORMS,
        evaluate=True,
    )
