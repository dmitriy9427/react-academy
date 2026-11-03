# Подстановка настоящих выводов лабы в check.sample (24/04). Запуск:
#   SP=<scratchpad> python3 docs/snippets/lab-subst.py content/NN-модуль/урок.ex.ts 1 2 3 5
# В .ex.ts в sample стоят шаблоны @@S1@@, @@S2@@…; выводы шагов лежат в $SP/labfull/out/Sn.txt (см. lab-dump.md).
import re, os, sys
SP = os.environ['SP']
path, steps = sys.argv[1], [int(x) for x in sys.argv[2:]]
s = open(path, encoding='utf8').read()
for n in steps:
    t = open('%s/labfull/out/S%d.txt' % (SP, n), encoding='utf8').read()
    t = re.sub(r'\x1b\[[0-9;]*m', '', t).replace(SP + '/labfull', '/work')
    t = t.replace('\\', '\\\\').replace('`', '\\`').replace('${', '\\${')
    s = s.replace('@@S%d@@' % n, '\n' + t.rstrip('\n') + '\n')
open(path, 'w', encoding='utf8').write(s)
