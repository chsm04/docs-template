#!/usr/bin/env python3
"""제품 정본의 필수 파일, 색인 및 내용 확인. 외부 패키지는 필요 없다."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SECTIONS = {
    'definition': ['사용자와 문제', '제품의 경계', '원칙'],
    'prd': ['대표적인 사용 흐름', '제품이 보장해야 할 동작', '작업 완료의 의미', '성공 기준'],
    'features': ['기능과 인수 조건', '실패와 복구'],
    'domain': ['용어와 단위', '상태와 수명', '불변식과 반례'],
    'architecture': ['목표 아키텍처', '책임과 경계', '데이터 흐름과 배치', '변경 제약과 이유'],
    'roadmap': ['현재 범위', '다음 단계', '이후 계획'],
}


def readable(text):
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'(?ms)^\s*(`{3,}|~{3,}).*?^\s*\1\s*$', '', text)
    text = re.sub(r'`+[^`]*`+', '', text)
    lines = text.splitlines()
    result = []
    for i, line in enumerate(lines):
        if re.match(r'^(?: {4}|\t)', line):
            continue
        s = line.strip()
        if not s or re.match(r'^#{1,6}\s', s):
            continue
        if re.fullmatch(r'[|\s:\-]+', s):
            continue
        if '|' in s and i + 1 < len(lines) and '|' in lines[i + 1] and re.fullmatch(r'[|\s:\-]+', lines[i + 1]):
            continue
        s = re.sub(r'[|* _~\-\[\]()]+', ' ', s).strip()
        if s:
            result.append(s)
    return result


def main():
    errors = []
    index = ROOT / 'AGENTS.md'
    content = index.read_text(encoding='utf-8') if index.is_file() else ''
    content = re.sub(r'<!--.*?-->', '', content, flags=re.S)
    content = re.sub(r'(?ms)^\s*(`{3,}|~{3,}).*?^\s*\1\s*$', '', content)
    content = re.sub(r'`+[^`]*`+', '', content)
    match = re.search(r'(?ms)^##[ \t]+문서 색인[ \t]*#*[ \t]*$\n(.*?)(?=^#{1,2}[ \t]+|\Z)', content)
    content = match.group(1) if match else ''
    for name, required in SECTIONS.items():
        rel = f'docs/{name}.md'
        file = ROOT / rel
        if not re.search(r'\[[^\]]+\]\((?:\./)?' + re.escape(rel) + r'(?:#[^)]*)?\)', content):
            errors.append(f'AGENTS.md: {rel} 링크가 없어요')
        if not file.is_file():
            errors.append(f'{rel}: 파일이 없어요')
            continue
        body = file.read_text(encoding='utf-8')
        body = re.sub(r'<!--.*?-->', '', body, flags=re.S)
        body = re.sub(r'(?ms)^\s*(`{3,}|~{3,}).*?^\s*\1\s*$', '', body)
        headings = list(re.finditer(r'^##[ \t]+(.+?)[ \t]*#*[ \t]*$', body, flags=re.M))
        for title in required:
            matches = [i for i, h in enumerate(headings) if h.group(1) == title]
            if len(matches) != 1:
                errors.append(f'{rel}: {title} 절이 없거나 중복이에요')
                continue
            i = matches[0]
            section = body[headings[i].end():headings[i + 1].start() if i + 1 < len(headings) else len(body)]
            lines = readable(section)
            if not lines or any(re.search(r'(?i)(?<!\w)미정(?=$|[^\w]|입니다|이에요|이다|인|으로|이며|이고|을|의|이|은|된)|추후 작성|작성 예정|(?<![a-z])(tbd|todo)(?![a-z])', line) for line in lines):
                errors.append(f'{rel}: {title} 절에 작성된 내용이 없거나 미정 표시가 있어요')
    for error in errors:
        print(error, file=sys.stderr)
    return int(bool(errors))


if __name__ == '__main__':
    sys.exit(main())
