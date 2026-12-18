"""Generate anonymous dashboard aggregates. No user identifiers are exported.
GameDev: original events and purchases CSVs; E-commerce: gzip JSON from saved Google Sheets viewer.
Usage: python build-dashboards.py EVENTS.csv PURCHASE.csv sheet-4.json.gz --output-dir .
"""
import argparse, gzip, json
from pathlib import Path
from collections import defaultdict
from datetime import datetime
from decimal import Decimal
import pandas as pd

STAGES=['registration','tutorial_start','tutorial_finish','level_choice','pack_choice','purchase']
INTERVALS=[('registration','level_choice'),('level_choice','pack_choice'),('pack_choice','purchase'),('registration','purchase')]

def gamedev(e_path,p_path):
    e=pd.read_csv(e_path)
    p=pd.read_csv(p_path)
    e['start_time']=pd.to_datetime(e.start_time,errors='coerce')
    p['event_datetime']=pd.to_datetime(p.event_datetime,errors='coerce')
    reg=e[e.event_type.eq('registration') & e.start_time.ge('2018-01-01') & e.start_time.lt('2019-01-01')].groupby('user_id').start_time.min()
    ev=e[e.user_id.isin(reg.index)].rename(columns={'start_time':'time'})
    pu=p[p.user_id.isin(reg.index)].rename(columns={'event_datetime':'time'}).assign(event_type='purchase')
    log=pd.concat([ev,pu],ignore_index=True)
    ct=log.groupby(['user_id','event_type']).size().unstack(fill_value=0).reindex(columns=STAGES,fill_value=0)
    first=log.pivot_table(index='user_id',columns='event_type',values='time',aggfunc='min').reindex(columns=STAGES)
    u=ct.copy()
    u['month']=reg.dt.strftime('%Y-%m')
    u['group']='never'
    u.loc[ct.tutorial_start.gt(0),'group']='unfinished'
    u.loc[ct.tutorial_finish.gt(0),'group']='completed'
    u['return_eligible']=ct.tutorial_start.gt(0)&ct.level_choice.gt(0)
    returns=log[log.event_type.eq('tutorial_start')][['user_id','time']].merge(first[['level_choice']].reset_index(),on='user_id')
    returned=set(returns[returns.time.gt(returns.level_choice)].user_id)
    u['returned']=u.return_eligible & u.index.isin(returned)
    u['repeat']=ct.tutorial_start.gt(1)
    u['tutorial_minutes']=(first.tutorial_finish-first.tutorial_start).dt.total_seconds()/60
    for i,(a,b) in enumerate(INTERVALS):
        u[f'interval{i}']=(first[b]-first[a]).dt.total_seconds()/3600
    rows=[]
    for (month,group),g in u.groupby(['month','group']):
        def stat(series):return [round(float(series.sum()),8),int(series.count())]
        rows.append(dict(month=month,group=group,users=len(g),payers=int(g.purchase.gt(0).sum()),
            reach=[int(g[n].gt(0).sum()) for n in STAGES],records=[int(g[n].sum()) for n in STAGES],
            repeat=int(g.repeat.sum()),eligible=int(g.return_eligible.sum()),returned=int(g.returned.sum()),
            tutorial=stat(g.tutorial_minutes),intervals=[stat(g[f'interval{i}']) for i in range(len(INTERVALS))]))
    assert sum(r['users'] for r in rows)==19926
    assert sum(r['payers'] for r in rows)==1600
    assert sum(r['returned'] for r in rows)==1386 and sum(r['eligible'] for r in rows)==8244
    return {'stages':STAGES,'intervals':INTERVALS,'rows':rows}

def money(v):
    return int(Decimal(str(v).replace('₽','').replace(' ','').replace('\xa0','').replace(',','.'))*100)

def date(v):return datetime.strptime(v,'%d.%m.%Y').strftime('%Y-%m-%d')

def ecommerce(path):
    raw=json.loads(gzip.decompress(Path(path).read_bytes()))
    assert raw[0]==['uid','week_date','first_visit_cahort','first_purchase_cahort','life_time_visit','life_time_purchase','event_type','price_rub','cogs_rub','acq_cost_dup','acq_cost','source','region']
    users=defaultdict(lambda:{'orders':0,'revenue':0,'ops':0,'acq':0,'weeks':set(),'profile':None,'purchase_cohort':None})
    max_week=max(date(r[1]) for r in raw[1:])
    for r in raw[1:]:
        assert len(r)==13 and r[6] in ('visit','purchase')
        u=users[r[0]]
        profile=(date(r[2]),r[11],r[12])
        assert u['profile'] in (None,profile)
        u['profile']=profile
        u['acq']+=money(r[10])
        u['revenue']+=money(r[7])
        u['ops']+=money(r[8])
        if r[6]=='purchase':
            u['orders']+=1
            u['purchase_cohort']=date(r[3])
            u['weeks'].add(int(r[5]))
    groups=defaultdict(lambda:[0]*6)
    heat=defaultdict(lambda:[0]*9)
    for u in users.values():
        g=groups[u['profile']]
        for i,k in enumerate([1,int(u['orders']>0),u['orders'],u['revenue'],u['ops'],u['acq']]):g[i]+=k
        if u['orders']:
            h=heat[(*u['profile'],u['purchase_cohort'])]
            for w in u['weeks']:
                assert 0<=w<9
                h[w]+=1
    assert [sum(g[i] for g in groups.values()) for i in range(6)]==[3637,2497,5878,512693400,258525999,127199600]
    assert [sum(h[i] for h in heat.values()) for i in range(9)]==[2497,454,261,156,96,65,42,17,5]
    return {'fields':['cohort','channel','region','users','buyers','orders','revenue_cents','ops_cents','acq_cents'],
            'rows':[[*k,*v] for k,v in sorted(groups.items())],
            'heatFields':['visit_cohort','channel','region','purchase_cohort','week0','week1','week2','week3','week4','week5','week6','week7','week8'],
            'heat':[[*k,*v] for k,v in sorted(heat.items())],
            'last_week':max_week}

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('events');a.add_argument('purchases');a.add_argument('sheet')
    a.add_argument('--output-dir',default='.')
    args=a.parse_args();d=Path(args.output_dir);d.mkdir(parents=True,exist_ok=True)
    for name,obj in [('gamedev-dashboard',gamedev(args.events,args.purchases)),('ecommerce-dashboard',ecommerce(args.sheet))]:
        target=d/(name+'.json');target.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        print(name,len(obj['rows']),target.stat().st_size)
