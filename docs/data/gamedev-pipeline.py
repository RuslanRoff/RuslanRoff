"""Reproduce the GameDev portfolio pipeline from two local training CSVs.
Usage: python gamedev-pipeline.py EVENTS.csv PURCHASE.csv --output gamedev-pipeline.json
Dependencies: pandas. Outputs aggregate metrics only; no player identifiers or raw records.
"""
import argparse
import json
from pathlib import Path
import pandas as pd

def analyse(events_path, purchase_path):
    e = pd.read_csv(events_path)
    p = pd.read_csv(purchase_path)
    raw = {
        'events_rows': len(e), 'purchases_rows': len(p),
        'events_users': e.user_id.nunique(), 'purchase_users': p.user_id.nunique(),
        'events_duplicates': int(e.duplicated().sum()), 'purchase_duplicates': int(p.duplicated().sum()),
        'events_duplicate_ids': int(e.id.duplicated().sum()), 'purchase_duplicate_ids': int(p.id.duplicated().sum()),
        'missing_level': int(e.selected_level.isna().sum()), 'missing_tutorial': int(e.tutorial_id.isna().sum()),
        'purchase_missing': int(p.isna().sum().sum()),
        'purchase_unmatched': int((~p.user_id.isin(e.user_id)).sum()),
        'purchase_users_repeated': int(p.user_id.duplicated().sum()),
    }
    e['start_time'] = pd.to_datetime(e.start_time, errors='coerce')
    p['event_datetime'] = pd.to_datetime(p.event_datetime, errors='coerce')
    raw.update(invalid_events=int(e.start_time.isna().sum()),
               invalid_registration=int((e.event_type.eq('registration') & e.start_time.isna()).sum()),
               invalid_purchases=int(p.event_datetime.isna().sum()),
               events_min=e.start_time.min().isoformat(), events_max=e.start_time.max().isoformat(),
               purchase_min=p.event_datetime.min().isoformat(), purchase_max=p.event_datetime.max().isoformat())
    event_types = e.groupby('event_type').user_id.agg(['size','nunique'])
    eids = e.loc[e.event_type.eq('registration') & e.start_time.ge('2018-01-01') &
                 e.start_time.lt('2019-01-01'), 'user_id'].unique()
    ev = e.loc[e.user_id.isin(eids)].rename(columns={'start_time':'time'}).copy()
    pu = p.loc[p.user_id.isin(eids)].rename(columns={'event_datetime':'time'}).assign(event_type='purchase')
    cols = ['id','user_id','time','event_type','amount','selected_level','tutorial_id']
    log = pd.concat([ev,pu], ignore_index=True).reindex(columns=cols)
    cohort = {'users': len(eids),'events':len(ev),'purchases':len(pu),'merged':len(log),
              'invalid_times':int(log.time.isna().sum()), 'events_after_2018':int(ev.time.ge('2019-01-01').sum()),
              'purchases_after_2018':int(pu.time.ge('2019-01-01').sum()),
              'unique_payers':pu.user_id.nunique(), 'purchase_rows_repeat_user':int(pu.user_id.duplicated().sum())}
    counts = log.groupby(['user_id','event_type']).size().unstack(fill_value=0)
    first = log.pivot_table(index='user_id',columns='event_type',values='time',aggfunc='min')
    names = ['registration','tutorial_start','tutorial_finish','level_choice','pack_choice','purchase']
    reach = [{'event':n, 'records':int(log.event_type.eq(n).sum()), 'users':int(counts[n].gt(0).sum())} for n in names]
    # The original conversion expression uses a purchase count mean.
    # Here we explicitly use a boolean payer flag; the results match because every payer has one purchase.
    segment = pd.Series('never',index=counts.index)
    segment[counts.tutorial_start.gt(0)] = 'unfinished'
    segment[counts.tutorial_finish.gt(0)] = 'completed'
    payer = counts.purchase.gt(0)
    groups=[]
    for group,mask in [('never',segment.eq('never')),('unfinished',segment.eq('unfinished')),('completed',segment.eq('completed')),('not_completed',~segment.eq('completed'))]:
        users=int(mask.sum()); payers=int(payer[mask].sum())
        groups.append({'key':group,'users':users,'payers':payers,'conversion':round(100*payers/users,6) if users else None})
    # Reproduce the notebook's timing population: users who started tutorial, grouped by completion.
    # The never-started group is not included in the timing comparison.
    timing=first.loc[counts.tutorial_start.gt(0)].copy()
    timing['completed']=counts.loc[timing.index,'tutorial_finish'].gt(0)
    stages = [('registration','level_choice'),('level_choice','pack_choice'),('pack_choice','purchase'),('registration','purchase')]
    intervals=[]
    for start,end in stages:
        delta=(timing[end]-timing[start]).dt.total_seconds()/3600
        complete=delta[timing.completed].dropna(); incomplete=delta[~timing.completed].dropna()
        intervals.append({'start':start,'end':end,'completed_hours':float(complete.mean()),
                          'unfinished_hours':float(incomplete.mean()),'completed_n':len(complete),'unfinished_n':len(incomplete),
                          'delta_hours':float(incomplete.mean()-complete.mean())})
    tutorial_delta=(timing.tutorial_finish-timing.tutorial_start).dt.total_seconds()/60
    # Return after first level choice, among tutorial starters with a recorded level choice.
    level=timing.loc[timing.level_choice.notna(),['level_choice']]
    check=log.loc[log.event_type.eq('tutorial_start'),['user_id','time']].merge(level.reset_index(),on='user_id',how='inner')
    returned=check.loc[check.time.gt(check.level_choice),'user_id'].nunique()
    return {'raw':raw, 'raw_event_types':{k:{'records':int(v['size']),'users':int(v['nunique'])} for k,v in event_types.to_dict('index').items()},
            'cohort':cohort,'reach':reach,'merged_columns':cols,'pivot_users':len(first),
            'repeat_tutorial_users':int(counts.tutorial_start.gt(1).sum()),
            'groups':groups,'intervals':intervals,'tutorial_mean_minutes':float(tutorial_delta.mean()),
            'tutorial_n':int(tutorial_delta.count()),'return_users':int(returned),'return_denominator':len(level),
            'return_percent':100*returned/len(level)}
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('events'); parser.add_argument('purchases'); parser.add_argument('--output',default='gamedev-pipeline.json')
    args=parser.parse_args()
    result=analyse(args.events,args.purchases)
    Path(args.output).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(f"Generated aggregate data: {args.output}")
if __name__=='__main__': main()
