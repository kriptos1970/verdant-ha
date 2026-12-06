"""Behavior fixtures derived from Models.swift/CarePlanLearner.swift, not UI internals."""
from datetime import datetime, timezone
from uuid import uuid4
from plantcare_web.backend.domain import schedule, learning, safe_water, minimum_water, stable_water, early_watering_evidence, action_reason
from plantcare_web.backend.care_kinds import canonical_kind

def plant(**values):
    return dict(id=str(uuid4()).upper(),name='Monstera',species='Monstera deliciosa',room='Salotto',category='Tropicale',light='Luce indiretta',wateringInterval=7,fertilizingInterval=21,acquiredOn='2026-01-01T12:00:00Z',lastWatered='2026-11-01T12:00:00Z',history=[],**values)

def action(p,kind): return next(x for x in schedule(p,'Europe/Rome',datetime(2026,11,8,tzinfo=timezone.utc)) if x['kind']==canonical_kind(kind))

def test_fertilizer_aligns_with_first_water_on_or_after_requested():
    p=plant();p['lastFertilized']='2026-10-20T12:00:00Z'
    assert action(p,'Concima')['dueDate']=='2026-11-14T23:00:00Z'

def test_deleted_water_is_authoritative_does_not_resurrect_legacy_date():
    p=plant();p['history']=[{'id':'e','kind':'Annaffia','date':'2026-11-05T12:00:00Z','deletedAt':'2026-11-06T12:00:00Z','status':'completed'}]
    assert action(p,'Annaffia')['dueDate']=='2026-01-08T12:00:00Z'

def test_latest_completed_and_postponements_reduce_in_date_order():
    p=plant();p['history']=[{'kind':'Annaffia','date':'2026-11-02T12:00:00Z','status':'completed'},{'kind':'Annaffia','date':'2026-11-04T12:00:00Z','status':'postponed','postponedUntil':'2026-11-20T12:00:00Z'}]
    assert action(p,'Annaffia')['dueDate']=='2026-11-20T12:00:00Z'
    p['history'].append({'kind':'Annaffia','date':'2026-11-05T12:00:00Z','status':'completed'})
    assert action(p,'Annaffia')['dueDate']=='2026-11-12T12:00:00Z'

def test_calendar_arithmetic_crosses_dst_without_shifting_local_hour():
    p=plant();p['lastWatered']='2026-10-24T10:00:00Z';p['wateringInterval']=2
    assert action(p,'Annaffia')['dueDate']=='2026-10-26T11:00:00Z'

def test_water_override_only_postpones():
    p=plant();p['nextWateringOverride']='2026-11-02T00:00:00Z'
    assert action(p,'Annaffia')['dueDate']=='2026-11-08T12:00:00Z'

def test_learning_requires_three_dates_and_moves_only_one_day():
    p=plant()
    p['history']=[{'kind':'Annaffia','date':f'2026-11-{d:02}T12:00:00Z','status':'completed'} for d in [1,10]]
    assert learning(p,7,'Europe/Rome') is None
    p['history'].append({'kind':'Annaffia','date':'2026-11-19T12:00:00Z','status':'completed'})
    result=learning(p,7,'Europe/Rome')
    assert result['learnedIntervalDays']==8
    assert result['observedIntervalDays']==9
    assert result['confidence']==2/6

def test_learning_uses_honoured_postponements_for_a_two_day_step():
    p=plant();p['wateringInterval']=7
    p['history']=[
        {'kind':'Annaffia','date':'2026-11-01T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-10T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-20T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-03T12:00:00Z','status':'postponed','postponedUntil':'2026-11-06T12:00:00Z'},
        {'kind':'Annaffia','date':'2026-11-12T12:00:00Z','status':'postponed','postponedUntil':'2026-11-15T12:00:00Z'},
    ]
    result=learning(p,7,'Europe/Rome')
    assert result['observedIntervalDays']==10
    assert result['honoredPostponements']==2
    assert result['adaptiveStepDays']==2
    assert result['learnedIntervalDays']==9


def test_learning_uses_early_postponements_for_a_two_day_step():
    p=plant();p['wateringInterval']=7
    p['history']=[
        {'kind':'Annaffia','date':'2026-11-01T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-05T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-09T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-02T12:00:00Z','status':'postponed','postponedUntil':'2026-11-10T12:00:00Z'},
        {'kind':'Annaffia','date':'2026-11-06T12:00:00Z','status':'postponed','postponedUntil':'2026-11-12T12:00:00Z'},
    ]
    result=learning(p,7,'Europe/Rome')
    assert result['earlyPostponements']==2
    assert result['adaptiveStepDays']==2
    assert result['learnedIntervalDays']==5


def test_learning_does_not_accelerate_for_late_gaps_without_postponement():
    p=plant();p['wateringInterval']=7
    p['history']=[
        {'kind':'Annaffia','date':'2026-11-01T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-11T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-21T12:00:00Z','status':'completed'},
    ]
    result=learning(p,7,'Europe/Rome')
    assert result['lateGapsWithoutPostponement']==2
    assert result['adaptiveStepDays']==1
    assert result['learnedIntervalDays']==8


def test_learning_step_is_capped_by_grower_experience():
    p=plant();p['wateringInterval']=10
    p['history']=[
        {'kind':'Annaffia','date':'2026-11-01T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-14T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-28T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-12-05T12:00:00Z','status':'completed'},
        {'kind':'Annaffia','date':'2026-11-02T12:00:00Z','status':'postponed','postponedUntil':'2026-11-05T12:00:00Z'},
        {'kind':'Annaffia','date':'2026-11-16T12:00:00Z','status':'postponed','postponedUntil':'2026-11-20T12:00:00Z'},
        {'kind':'Annaffia','date':'2026-11-30T12:00:00Z','status':'postponed','postponedUntil':'2026-12-02T12:00:00Z'},
    ]
    beginner=learning(p,10,'Europe/Rome',experience='principiante')
    intermediate=learning(p,10,'Europe/Rome',experience='intermedio')
    expert=learning(p,10,'Europe/Rome',experience='esperto')
    professional=learning(p,10,'Europe/Rome',experience='professionista')
    assert beginner['adaptiveStepDays']==1 and beginner['learnedIntervalDays']==11
    assert intermediate['adaptiveStepDays']==2 and intermediate['learnedIntervalDays']==12
    assert expert['adaptiveStepDays']==3 and expert['learnedIntervalDays']==13
    assert professional['adaptiveStepDays']==3 and professional['maxAdaptiveStepDays']==4
    assert expert['experience']=='esperto'


def test_succulent_safety_has_priority_over_ai_proposals():
    p=plant();p['category']='Succulenta';p['light']='Luce bassa'
    assert minimum_water(p)==30
    assert safe_water(p,1)==30

def test_ai_action_reason_ignores_stale_learning():
    p=plant();p['carePlanMode']='AI'
    p['adaptivePlan']={'seasonName':'Riposo vegetativo','revisionSource':'AI','revisionReason':'Freddo e rinvii onorati.','careLearning':{'explanation':'Le ultime cure indicano circa 5 giorni tra le annaffiature.'}}
    reason=action_reason(p,'water',9,language='it')
    assert 'Freddo e rinvii onorati' in reason
    assert '5 giorni' not in reason


def test_safe_water_keeps_physical_bounds_without_the_old_ai_percent():
    p=plant();p['adaptivePlan']={'verdantWateringDays':12};p['wateringInterval']=15;p['careFrequencyPreference']='Frequente'
    assert stable_water(p)==10
    assert safe_water(p,100)==35


def test_repeated_early_waterings_reduce_interval_with_profile_guardrails():
    p = plant()
    p['wateringInterval'] = 10
    p['history'] = [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'completed',
         'wateringDueDate': f'2026-11-{day+3:02}T12:00:00Z'}
        for day in [1, 8, 15, 22]
    ]
    beginner = learning(p, 10, 'Europe/Rome', experience='principiante')
    expert = learning(p, 10, 'Europe/Rome', experience='esperto')
    assert expert['earlyWaterings'] == 3
    assert expert['inferredEarlyWaterings'] == 0
    assert expert['learnedIntervalDays'] == 7
    assert beginner['learnedIntervalDays'] == 9
    assert 'anticipate' in expert['explanation']


def test_historical_short_intervals_are_labelled_inferred_not_confirmed():
    p = plant()
    p['wateringInterval'] = 10
    p['history'] = [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'completed'}
        for day in [1, 8, 15, 22]
    ]
    result = learning(p, 10, 'Europe/Rome', experience='esperto')
    assert result['earlyWaterings'] == 0
    assert result['inferredEarlyWaterings'] == 3
    assert result['learnedIntervalDays'] == 7


def test_duplicate_same_day_and_deleted_waterings_do_not_strengthen_learning():
    p = plant()
    p['wateringInterval'] = 10
    p['history'] = [
        {'kind': 'water', 'date': '2026-11-01T12:00:00Z', 'status': 'completed'},
        {'kind': 'water', 'date': '2026-11-08T12:00:00Z', 'status': 'completed'},
        {'kind': 'water', 'date': '2026-11-08T15:00:00Z', 'status': 'completed'},
        {'kind': 'water', 'date': '2026-11-09T12:00:00Z', 'status': 'completed',
         'deletedAt': '2026-11-10T12:00:00Z'},
    ]
    assert learning(p, 10, 'Europe/Rome') is None


def test_learning_never_shortens_below_species_minimum():
    p = plant()
    p.update(category='Succulenta', light='Luce bassa', wateringInterval=30)
    p['history'] = [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'completed'}
        for day in [1, 8, 15, 22]
    ]
    assert learning(p, 30, 'Europe/Rome', experience='professionista')['learnedIntervalDays'] >= 30


def test_recorded_due_dates_do_not_follow_later_interval_changes():
    p = plant()
    p['wateringInterval'] = 30
    p['history'] = [
        {'kind': 'water', 'date': '2026-11-01T12:00:00Z', 'status': 'completed'},
        {'kind': 'water', 'date': '2026-11-09T12:00:00Z', 'status': 'completed',
         'wateringDueDate': '2026-11-08T12:00:00Z'},
        {'kind': 'water', 'date': '2026-11-15T12:00:00Z', 'status': 'completed',
         'wateringDueDate': '2026-11-16T12:00:00Z'},
    ]
    result = early_watering_evidence(p)
    assert result['earlyWaterings'] == 1
    assert result['inferredEarlyWaterings'] == 0
    assert result['earlyWateringEvents'][0]['daysEarly'] == 1


def test_multiple_postponements_in_one_cycle_do_not_accelerate_learning():
    p = plant()
    p['history'] = [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'completed'}
        for day in [1, 10, 19]
    ] + [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'postponed',
         'postponedUntil': f'2026-11-{day+1:02}T12:00:00Z'}
        for day in [3, 5, 7]
    ]
    result = learning(p, 7, 'Europe/Rome', experience='professionista')
    assert result['honoredPostponements'] == 3
    assert result['honoredPostponementCycles'] == 1
    assert result['adaptiveStepDays'] == 1


def test_waterings_and_postponements_in_opposing_directions_remain_prudent():
    p = plant()
    p['wateringInterval'] = 10
    p['history'] = [
        {'kind': 'water', 'date': f'2026-11-{day:02}T12:00:00Z', 'status': 'completed'}
        for day in [1, 8, 15, 22]
    ] + [
        {'kind': 'water', 'date': '2026-11-04T12:00:00Z', 'status': 'postponed',
         'postponedUntil': '2026-11-06T12:00:00Z'},
    ]
    result = learning(p, 10, 'Europe/Rome', experience='professionista')
    assert result['honoredPostponements'] == 1
    assert result['inferredEarlyWaterings'] == 3
    assert result['adaptiveStepDays'] == 1
