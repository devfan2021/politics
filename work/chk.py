import re
from collections import Counter
txt = open('work/txt/七上道法专项练习题-新版_七上道法【主观题】期末专练42题.txt', encoding='utf-8').read()
lines = [l.strip() for l in txt.split("\n") if l.strip() and not l.strip().startswith(("===PAGE","七上道法【主观题】","第 ","微信公众号"))]
text = "\n".join(lines)
first_ans = text.find("【答案】")
q_part = text[:first_ans]
ms = list(re.finditer(r"(?m)^(\d{1,2})．", q_part))
seq = [m.group(1) for m in ms]
c = Counter(seq)
print("count:", len(seq), "dupes:", {k:v for k,v in c.items() if v>1})
expected = [str(i) for i in range(1,43)]
print("seq == 1..42:", seq == expected)
for k in c:
    if c[k] > 1:
        for m in ms:
            if m.group(1) == k:
                print("  n", k, "@", m.start(), repr(text[m.end():m.end()+50].replace("\n","|")))
