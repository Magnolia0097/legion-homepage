# 제목 글꼴(thief-display.woff2)을 다시 만든다.
# 주아체에서 화면 문구에 나오는 글자만 추려 용량을 줄였다. 제목이나 단추에 새 글자를 썼을 때만 돌리면 된다.
#
#   pip install fonttools brotli
#   python components/thief/fonts/subset.py
import re
import subprocess
import tarfile
import tempfile
from pathlib import Path

from fontTools.merge import Merger
from fontTools.ttLib import TTFont

HERE = Path(__file__).resolve().parent
FRONTEND = HERE.parents[2]
SOURCE = '@fontsource/jua@6.0.0'  # 라이선스: OFL.txt

files = [*FRONTEND.glob('components/thief/*.tsx'), FRONTEND / 'lib/thief/content.ts', FRONTEND / 'app/game/page.tsx']
code = '\n'.join(file.read_text(encoding='utf-8') for file in files)
text = re.sub(r'//.*|/\*[\s\S]*?\*/', '', code)  # 주석은 뺀다
ascii_letters = ''.join(map(chr, range(0x20, 0x7F)))
letters = ''.join(sorted(set(re.findall(r'[가-힣ㄱ-ㅣ]', text)))) + ascii_letters

with tempfile.TemporaryDirectory() as tmp:
    packed = subprocess.run(['npm', 'pack', SOURCE, '--silent'], cwd=tmp, check=True, capture_output=True, text=True)
    with tarfile.open(Path(tmp, packed.stdout.strip())) as archive:
        archive.extractall(tmp, filter='data')
    parts = []
    for name in ('latin', 'korean'):  # 영문과 한글이 다른 파일에 들어 있다
        part = str(Path(tmp, f'{name}.ttf'))
        subprocess.run([
            'pyftsubset', str(Path(tmp, f'package/files/jua-{name}-400-normal.woff2')),
            f'--text={letters}', '--layout-features=', '--name-IDs=*', f'--output-file={part}',
        ], check=True)
        parts.append(part)
    font = Merger().merge(parts)

out = HERE / 'thief-display.woff2'
font.flavor = 'woff2'
font.save(out)
missing = [letter for letter in letters if ord(letter) not in TTFont(out).getBestCmap()]
print(f'글자 {len(letters)}개, {out.stat().st_size // 1024}KB', f'원본에 없는 글자: {missing}' if missing else '')
