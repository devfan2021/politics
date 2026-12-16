import json, re
txt = open('site/js/data.js', encoding='utf-8').read()
D = json.loads(txt[txt.index('{'):txt.rindex('}')+1])
print("--- units/lessons:")
for u in D['units']:
    print(u['no'], u['title'], [(l['no'], l['title'], len(l['sections'])) for l in u['lessons']])
print("--- must52[0]:", D['must52'][0])
print("--- easy29[0]:", D['easy29'][0])
print("--- quotes[0]:", D['quotes'][0])
m17 = [m for m in D['mc'] if m['n']==17][0]
print("--- mc17:", m17['text'][:40], m17['options'], m17['answer'], m17['lesson'])
m1 = D['mc'][0]
print("--- mc1:", m1['text'][:40], m1['options'], m1['answer'], m1['lesson'])
print("--- subj1 q:", D['subj'][0]['q'][:60].replace('\n','|'))
print("--- subj1 a:", D['subj'][0]['a'][:60].replace('\n','|'))
ls = D['units'][0]['lessons'][0]
print("--- lesson2 first item:", json.dumps(ls['sections'][0], ensure_ascii=False)[:200])
