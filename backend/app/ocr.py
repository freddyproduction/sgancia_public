"""Bounded, local-only receipt OCR. Results are suggestions and are never persisted."""
import csv
import io
import re
import resource
import subprocess

AMOUNT = re.compile(r'(?<!\d)(?:\d{1,3}(?:[ .]\d{3})+|\d+)(?:[,.]\d{2,3})?(?!\d)')
TOTAL_WORDS = ('totale', 'da pagare', 'importo pagato', 'total', 'amount due')


class OCRTimeout(Exception):
    pass


class OCRUnavailable(Exception):
    pass


def _limits():
    resource.setrlimit(resource.RLIMIT_CPU, (10, 10))
    resource.setrlimit(resource.RLIMIT_AS, (768 * 1024 * 1024, 768 * 1024 * 1024))


def _amount(value):
    value = value.replace(' ', '')
    if ',' in value and '.' in value:
        if value.rfind(',') > value.rfind('.'):
            value = value.replace('.', '').replace(',', '.')
        else:
            value = value.replace(',', '')
    elif ',' in value:
        value = value.replace('.', '').replace(',', '.')
    elif value.count('.') > 1:
        parts = value.split('.')
        value = ''.join(parts[:-1]) + '.' + parts[-1]
    return value


def parse_tsv(tsv: str):
    lines = {}
    for row in csv.DictReader(io.StringIO(tsv), delimiter='\t'):
        if row.get('level') != '5' or not row.get('text', '').strip():
            continue
        try:
            confidence = max(0, min(100, int(float(row.get('conf', '-1')))))
        except ValueError:
            confidence = 0
        key = (row.get('page_num'), row.get('block_num'), row.get('par_num'), row.get('line_num'))
        line = lines.setdefault(key, {'words': [], 'confidence': []})
        line['words'].append(row['text'].strip())
        if confidence:
            line['confidence'].append(confidence)
    result = []
    for line in lines.values():
        text = ' '.join(line['words'])
        confidence = round(sum(line['confidence']) / len(line['confidence'])) if line['confidence'] else 0
        matches = [_amount(m.group(0)) for m in AMOUNT.finditer(text)]
        if text:
            result.append({'text': text[:300], 'confidence': confidence, 'amounts': matches})
    total = None
    for line in result:
        if line['amounts'] and any(word in line['text'].casefold() for word in TOTAL_WORDS):
            total = line['amounts'][-1]
    items = []
    for line in result:
        lowered = line['text'].casefold()
        if not line['amounts'] or any(word in lowered for word in TOTAL_WORDS):
            continue
        description = AMOUNT.sub('', line['text']).strip(' -:|')[:120]
        if description:
            items.append({'description': description, 'amount': line['amounts'][-1], 'confidence': line['confidence']})
    return {'lines': result[:120], 'total': total, 'items': items[:50]}


def extract(image: bytes):
    try:
        result = subprocess.run(
            ['tesseract', 'stdin', 'stdout', '-l', 'ita+eng', '--psm', '6', 'tsv'],
            input=image, capture_output=True, timeout=12, check=False, preexec_fn=_limits,
            env={'PATH': '/usr/bin:/bin', 'LANG': 'C.UTF-8', 'LC_ALL': 'C.UTF-8'},
        )
    except subprocess.TimeoutExpired as exc:
        raise OCRTimeout from exc
    except FileNotFoundError as exc:
        raise OCRUnavailable from exc
    if result.returncode:
        raise OCRUnavailable
    return parse_tsv(result.stdout.decode('utf-8', 'replace'))
