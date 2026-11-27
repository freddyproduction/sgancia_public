#!/usr/bin/env python3
"""Check translations for literal and templated API error messages."""
import ast
import json
import os
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
backend = repo / "backend" / "app"
locales = repo / "frontend" / "src" / "locales"
http_messages: set[str] = set()
http_templates: set[str] = set()
value_messages: set[str] = set()
response_messages: set[str] = set()

def string_literals(node: ast.AST) -> set[str]:
    return {child.value for child in ast.walk(node) if isinstance(child, ast.Constant) and isinstance(child.value, str) and child.value.strip()}


def expression_parts(node: ast.AST) -> list[str | None]:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return [node.value]
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        return expression_parts(node.left) + expression_parts(node.right)
    return [None]


for source_path in backend.rglob("*.py"):
    try:
        tree = ast.parse(source_path.read_text(encoding="utf-8"), filename=str(source_path))
    except (SyntaxError, UnicodeDecodeError) as error:
        raise SystemExit(f"Cannot parse {source_path}: {error}")
    for node in ast.walk(tree):
        if isinstance(node, ast.Dict):
            for key, value in zip(node.keys, node.values):
                if isinstance(key, ast.Constant) and key.value == "message":
                    response_messages.update(string_literals(value))
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Dict):
            if any(isinstance(target, ast.Name) and target.id == "labels" for target in node.targets):
                response_messages.update(set().union(*(string_literals(value) for value in node.value.values)))
            if any(isinstance(target, ast.Name) and target.id == "PERMISSIONS" for target in node.targets):
                response_messages.update(set().union(*(string_literals(value) for value in node.value.values)))
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
            if any(isinstance(target, ast.Name) and target.id == "HELP" for target in node.targets):
                response_messages.add(node.value.value)
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
            for target in node.targets:
                if isinstance(target, ast.Subscript) and isinstance(target.slice, ast.Constant) and target.slice.value == "message":
                    response_messages.add(node.value.value)
        if isinstance(node, ast.Call):
            function = node.func
            name = function.id if isinstance(function, ast.Name) else function.attr if isinstance(function, ast.Attribute) else ""
            if name in {"translate", "say", "button"} and len(node.args) > 1:
                candidate=node.args[1] if name == "translate" else node.args[2] if len(node.args)>2 else None
                if isinstance(candidate, ast.Constant) and isinstance(candidate.value, str):
                    response_messages.add(candidate.value)
                elif name == "say" and isinstance(candidate, ast.IfExp):
                    for branch in (candidate.body,candidate.orelse):
                        if isinstance(branch,ast.Constant) and isinstance(branch.value,str):response_messages.add(branch.value)
                elif name == "say" and isinstance(candidate,ast.Subscript) and isinstance(candidate.value,ast.Dict):
                    response_messages.update(set().union(*(string_literals(value) for value in candidate.value.values)))
            for keyword in node.keywords:
                if keyword.arg == "message":
                    response_messages.update(string_literals(keyword.value))
            if name == "HTTPException":
                values = [*node.args, *(keyword.value for keyword in node.keywords if keyword.arg == "detail")]
                for value in values:
                    if isinstance(value, ast.Constant) and isinstance(value.value, str) and value.value.strip():
                        http_messages.add(value.value)
                    else:
                        parts = expression_parts(value)
                        if any(part for part in parts if isinstance(part, str)):
                            index = 0
                            template = ""
                            for part in parts:
                                if part is None:
                                    index += 1
                                    template += f"{{value{index}}}"
                                else:
                                    template += part
                            if "{" in template:
                                http_templates.add(template)
        if isinstance(node, ast.Raise) and isinstance(node.exc, ast.Call):
            function = node.exc.func
            name = function.id if isinstance(function, ast.Name) else function.attr if isinstance(function, ast.Attribute) else ""
            if name == "ValueError" and node.exc.args:
                value = node.exc.args[0]
                if isinstance(value, ast.Constant) and isinstance(value.value, str) and value.value.strip():
                    value_messages.add(value.value)

limit = int(os.environ.get("SGANCIA_I18N_MISSING_LIMIT", "12"))
incomplete = False
for locale in ("en", "es", "fr"):
    catalog = json.loads((locales / f"{locale}.json").read_text(encoding="utf-8"))
    for label, messages in (("HTTPException", http_messages), ("HTTPException template", http_templates), ("ValueError", value_messages), ("API/notification/Telegram message", response_messages)):
        missing = sorted(messages - catalog.keys())
        print(f"backend {locale} {label}: {len(messages) - len(missing)}/{len(messages)} tradotti; mancanti {len(missing)}")
        for message in missing[:limit]:
            print(f"  {json.dumps(message, ensure_ascii=False)}")
        if len(missing) > limit:
            print(f"  … altri {len(missing) - limit}")
        incomplete |= bool(missing)
if incomplete:
    raise SystemExit(1)
