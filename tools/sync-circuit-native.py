#!/usr/bin/env python3
"""웹의 ES3 호환 회로 기하·기호를 native 단독 JSX에 동기화한다. UI와 prefs는 건드리지 않는다."""
from pathlib import Path
import re
root = Path(__file__).resolve().parents[1]
web = root.parent / 'sci-illu-web'
script = root / '스크립트/01_물리학/전기 회로도.jsx'
core = (web / 'src/generators/circuit.js').read_text() + '\n' + (web / 'src/generators/circuit-layout.js').read_text()
core = re.sub(r'^import .*?;\n', '', core, flags=re.M)
core = re.sub(r'\bexport\s+', '', core)
core = re.sub(r'\b(?:let|const)\b', 'var', core)
core = core.replace("var f = (X, Y) => ((X - 5.205) * s).toFixed(2) + ',' + ((Y - 2.69) * s).toFixed(2);", "var f = function(X, Y) {return ((X - 5.205) * s).toFixed(2) + ',' + ((Y - 2.69) * s).toFixed(2);};")
core = re.sub(r',(?=\s*(?:(?://[^\n]*\n|/\*.*?\*/)\s*)*[}\]])', '', core, flags=re.S)
core = core.replace("type: 'path', data,", "type: 'path', data: data,")
core = re.sub(r"(y: [^,]+), r,", r"\1, r: r,", core)
core = core.replace("for (var dx of [-0.2, 0.9]) {",
                    "var shifts = [-0.2, 0.9];\n  for (var i = 0; i < shifts.length; i++) {\n    var dx = shifts[i];")
core = core.replace("Math.hypot(p1[0] - p0[0], p1[1] - p0[1])",
                    "Math.sqrt(Math.pow(p1[0] - p0[0], 2) + Math.pow(p1[1] - p0[1], 2))")
# ExtendScript는 이어진 삼항식을 왼쪽부터 묶으므로 else 쪽을 괄호로 묶는다 (tests/check-chained-ternary.js)
core = core.replace("target.branch === 'upper' ? upper : target.branch === 'lower' ? lower : common",
                    "target.branch === 'upper' ? upper : (target.branch === 'lower' ? lower : common)")

text = script.read_text()
a = text.index('\n', text.index('// BEGIN CIRCUIT CORE')) + 1
b = text.index('    // END CIRCUIT CORE', a)
script.write_text(text[:a] + core + '\n' + text[b:])
print('circuit native core synced')
