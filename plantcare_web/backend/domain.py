"""Ports of Models.swift scheduling and CarePlanLearner.swift.

Dates are ISO UTC on the wire, calendar arithmetic uses the configured timezone.
Native import alone accepts Swift's seconds since 2001-01-01.
"""
import math
import unicodedata
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from .care_kinds import canonical_kind, canonical_plant

UTC = timezone.utc
KINDS = {"water": "wateringInterval", "fertilize": "fertilizingInterval", "rotate": "rotationInterval", "repot": "repottingInterval", "prune": "pruningInterval", "inspect": "inspectionInterval", "progress": "progressInterval"}
EXTRA_KINDS = {"move", "treatment", "planUpdate"}

def now():
    return datetime.now(UTC)

def iso(value):
    return value.astimezone(UTC).isoformat().replace('+00:00', 'Z')

def parse(value):
    if not isinstance(value, str):
        raise ValueError('Data ISO non valida')
    result = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if result.tzinfo is None:
        result = result.replace(tzinfo=UTC)
    return result

def swift_round(value):
    return math.floor(value + .5) if value >= 0 else math.ceil(value - .5)

def normalize(value):
    return ''.join(c for c in unicodedata.normalize('NFD', value.lower()) if not unicodedata.combining(c))

def active_history(plant):
    return [e for e in plant.get('history', []) if not e.get('deletedAt')]

def care_state(plant, kind):
    kind = canonical_kind(kind)
    records = [e for e in plant.get('history', []) if e['kind'] == kind]
    active = [e for e in records if not e.get('deletedAt')]
    completed = [parse(e['date']) for e in active if e.get('status') != 'postponed']
    completion = max(completed) if completed else None
    acquired = parse(plant['acquiredOn'])
    legacy_key = {'water': 'lastWatered', 'fertilize': 'lastFertilized'}.get(kind)
    anchor = completion or (acquired if records else parse(plant.get(legacy_key) or plant['acquiredOn']))
    postponed = [e for e in active if e.get('status') == 'postponed']
    latest = max(postponed, key=lambda e: parse(e['date'])) if postponed else None
    defer = parse(latest['postponedUntil']) if latest and latest.get('postponedUntil') and (completion is None or parse(latest['date']) > completion) else None
    return anchor, defer

def next_water(plant, tz):
    anchor, deferred = care_state(plant, 'water')
    calculated = anchor.astimezone(tz) + timedelta(days=plant['wateringInterval'])
    return max([calculated] + ([parse(plant['nextWateringOverride'])] if plant.get('nextWateringOverride') else []) + ([deferred] if deferred else []))

def aligned_date(requested, water, interval, tz):
    requested_day = requested.astimezone(tz).replace(hour=0, minute=0, second=0, microsecond=0)
    first = water.astimezone(tz).replace(hour=0, minute=0, second=0, microsecond=0)
    steps = max(0, math.ceil((requested_day.date() - first.date()).days / max(1, interval)))
    return first + timedelta(days=steps * max(1, interval))

def schedule(plant, zone='Europe/Rome', at=None, language='it'):
    plant = canonical_plant(plant)
    tz = ZoneInfo(zone)
    today = (at or now()).astimezone(tz).date()
    water = next_water(plant, tz)
    result = []
    for kind, key in KINDS.items():
        interval = plant.get(key)
        if not interval or interval <= 0:
            continue
        anchor, deferred = care_state(plant, kind)
        if kind == 'water':
            due = water
        elif kind == 'fertilize':
            if plant.get('nextFertilizingOverride'):
                due = parse(plant['nextFertilizingOverride'])
            else:
                due = aligned_date(anchor.astimezone(tz) + timedelta(days=interval), water, plant['wateringInterval'], tz)
        else:
            due = anchor.astimezone(tz) + timedelta(days=interval)
        if deferred:
            due = max(due, deferred)
        result.append({'id': plant['id'] + ':' + kind, 'plantID': plant['id'], 'plantName': plant['name'], 'room': plant['room'], 'kind': kind, 'dueDate': iso(due), 'daysUntil': (due.astimezone(tz).date() - today).days, 'intervalDays': interval})
    from .treatments import treatment_actions
    result.extend(treatment_actions(plant,tz,at,language))
    return sorted(result, key=lambda a: (a['dueDate'], a['kind']))

def high_reserve(plant):
    species = normalize(plant.get('name', '') + ' ' + plant.get('species', ''))
    return plant.get('category') == 'Succulenta' or any(t in species for t in ['zamioculcas', 'zz plant', 'sansevieria', 'dracaena trifasciata', 'dracaena angolensis', 'dracaena masoniana', 'dracaena cylindrica'])

def minimum_water(plant):
    if not high_reserve(plant):
        return 1
    placement = (plant.get('adaptivePlan') or {}).get('placement')
    return {'Pieno sole': 12, 'Balcone riparato': 14, 'Interno luminoso': 18, 'Mezza ombra · balcone': 24, 'Patio': 24, 'Ombra': 30, 'Pianerottolo': 30, 'Interno poco luminoso': 30}.get(placement, {'Sole diretto': 12, 'Luce intensa': 14, 'Luce indiretta': 24, 'Luce bassa': 30}.get(plant.get('light'), 30))

def feed_days(desired, water):
    water = max(1, water)
    return min(365, max(2, swift_round(max(2 * water, desired) / water)) * water)

def safe_water(plant, proposed):
    """Keep AI proposals inside species and physical bounds, not inside a climate baseline."""
    minimum = minimum_water(plant)
    maximum = 60 if minimum > 1 else 35
    return max(minimum, min(maximum, max(2, int(proposed))))

def stable_water(plant):
    plan = plant.get('adaptivePlan') or {}
    baseline = plan.get('verdantWateringDays') or plan.get('botanicalWateringDays')
    minimum = minimum_water(plant)
    if baseline is not None:
        multiplier = {'Molto frequente': .7, 'Frequente': .85, 'Normale': 1, 'Diradata': 1.15, 'Molto diradata': 1.3}.get(plant.get('careFrequencyPreference'), 1)
        return min(120, max(minimum, swift_round(max(minimum, baseline) * multiplier)))
    return min(120, max(minimum, plant['wateringInterval']))

EXPERIENCE_LEVELS = ('principiante', 'intermedio', 'esperto', 'professionista')
EXPERIENCE_MAX_STEP = {'principiante': 1, 'intermedio': 2, 'esperto': 3, 'professionista': 4}

def normalize_experience(value):
    return value if value in EXPERIENCE_LEVELS else 'intermedio'

def early_watering_evidence(plant, zone='Europe/Rome', recent=None):
    """Compare actual completions with the due date recorded before each care command.

    Old events lack that snapshot: shorter gaps are estimates, not proof that the
    historical schedule was missed. Keep them separate in both learner and AI.
    """
    plant = canonical_plant(plant)
    tz = ZoneInfo(zone)
    completed = {}
    for event in sorted(active_history(plant), key=lambda e: parse(e['date'])):
        if event['kind']=='water' and event.get('status')!='postponed':
            completed.setdefault(parse(event['date']).astimezone(tz).date(), event)
    dates = sorted(completed)
    if recent is None:
        dates = dates[-9:]
    records = []
    allowed = set(recent) if recent is not None else None
    for previous, current in zip(dates, dates[1:]):
        if allowed is not None and (previous not in allowed or current not in allowed):
            continue
        event = completed[current]
        snapshot = event.get('wateringDueDate')
        if snapshot:
            try:
                due = parse(snapshot).astimezone(tz).date()
            except (ValueError, TypeError):
                snapshot = None
            else:
                source = 'recordedSchedule'
        if not snapshot:
            due = previous + timedelta(days=plant['wateringInterval'])
            source = 'inferredFromCurrentInterval'
        if current < due:
            records.append(dict(date=event['date'],dueDate=due.isoformat(),
                                daysEarly=(due-current).days,completedGapDays=(current-previous).days,
                                source=source,note=str(event.get('note') or '')[:300]))
    return dict(earlyWaterings=sum(e['source']=='recordedSchedule' for e in records),
                inferredEarlyWaterings=sum(e['source']=='inferredFromCurrentInterval' for e in records),
                earlyWateringEvents=records[-8:])

def water_learning_evidence(plant, zone='Europe/Rome', recent=None):
    """Honoured postponements are intentional evidence; late gaps without one are weaker."""
    tz = ZoneInfo(zone)
    def day(value):
        return parse(value).astimezone(tz).date()
    events = [e for e in active_history(plant) if e['kind'] == 'water']
    completed = recent or sorted(day(e['date']) for e in events if e.get('status') != 'postponed')
    starts = []
    for event in events:
        if event.get('status') != 'postponed' or not event.get('postponedUntil'):
            continue
        start = day(event['date'])
        if completed and not (completed[0] <= start <= completed[-1]):
            continue
        due = day(event['postponedUntil'])
        after = [d for d in completed if d > start]
        if not after:
            continue
        outcome = 'honored' if min(after) >= due else 'early'
        starts.append((start, outcome, max(0, (due-start).days), min(after)))
    honoured = [days for _, outcome, days, _ in starts if outcome == 'honored' and days >= 1]
    early = sum(1 for _, outcome, _, _ in starts if outcome == 'early')
    honoured_cycles = len({completion for _, outcome, days, completion in starts if outcome=='honored' and days>=1})
    early_cycles = len({completion for _, outcome, _, completion in starts if outcome=='early'})
    deferred = sorted(honoured)
    median_deferred = 0
    if deferred:
        mid = len(deferred)//2
        median_deferred = deferred[mid] if len(deferred) % 2 else swift_round((deferred[mid-1]+deferred[mid])/2)
    current = min(35, max(2, plant['wateringInterval']))
    late = 0
    for a, b in zip(completed, completed[1:]):
        gap = (b-a).days
        if gap > current + 2 and not any(a < start <= b for start, _, _, _ in starts):
            late += 1
    return {'honoredPostponements': len(honoured), 'earlyPostponements': early,
            'honoredPostponementCycles': honoured_cycles, 'earlyPostponementCycles': early_cycles,
            'medianDeferredDays': median_deferred, 'lateGapsWithoutPostponement': late,
            **early_watering_evidence(plant,zone,completed)}

def learning(plant, baseline, zone, language='it', experience='intermedio'):
    plant = canonical_plant(plant)
    experience = normalize_experience(experience)
    max_step = EXPERIENCE_MAX_STEP[experience]
    dates = sorted({parse(e['date']).astimezone(ZoneInfo(zone)).date() for e in active_history(plant) if e['kind'] == 'water' and e.get('status') != 'postponed'})
    if len(dates) < 3:
        return None
    recent = dates[-7:]
    gaps = sorted((b-a).days for a,b in zip(recent, recent[1:]) if (b-a).days > 0)
    if len(gaps) < 2:
        return None
    n = len(gaps)
    median = gaps[n//2] if n % 2 else swift_round((gaps[n//2-1] + gaps[n//2])/2)
    baseline = max(2, baseline)
    distance = max(1, swift_round(baseline * .3))
    target = min(min(35, baseline + distance), max(max(2, baseline-distance), median))
    target = max(minimum_water(plant), target)
    current = min(35, max(2, plant['wateringInterval']))
    evidence = water_learning_evidence(plant, zone, recent)
    honoured = evidence['honoredPostponements']
    honoured_cycles = evidence['honoredPostponementCycles']
    early = evidence['earlyPostponements']
    early_water = evidence['earlyWaterings']
    inferred_early = evidence['inferredEarlyWaterings']
    short_signals = max(evidence['earlyPostponementCycles'], early_water + inferred_early)
    late = evidence['lateGapsWithoutPostponement']
    step = 1
    if target > current and honoured_cycles >= 2 and short_signals < 2 and evidence['medianDeferredDays'] >= 1:
        step = min(max_step, honoured_cycles)
    elif target < current and short_signals >= 2 and honoured == 0:
        step = min(max_step, short_signals)
    step = min(step, abs(target-current)) if target != current else 0
    learned = current + (step if target > current else -step if target < current else 0)
    learned = max(minimum_water(plant), learned)
    if language == 'en':
        if step > 0 and target > current and honoured_cycles:
            reason = f'{honoured} honoured postponements across {honoured_cycles} watering cycles suggest slower drying.'
        elif step > 0 and target < current and early_water + inferred_early:
            reason = f'Early waterings: {early_water} against recorded due dates, {inferred_early} inferred from shorter historical gaps; possible faster drying, not a moisture measurement.'
        elif step == 2 and target < current:
            reason = f'{early} postponements followed by earlier watering suggest a shorter rhythm.'
        elif late and not honoured:
            reason = 'Late gaps without a postponement do not accelerate learning.'
        else:
            reason = 'Prudent change.'
        explanation = f'The latest care suggests about {median} days between waterings. Honoured postponements: {honoured}, early: {early}, late gaps without postponement: {late}. {reason} Change: {learned-current:+d} days.'
    else:
        if step > 0 and target > current and honoured_cycles:
            reason = f'{honoured} rinvii onorati in {honoured_cycles} cicli suggeriscono un’asciugatura più lenta.'
        elif step > 0 and target < current and early_water + inferred_early:
            reason = f'Annaffiature anticipate: {early_water} rispetto a scadenze registrate, {inferred_early} stimate da intervalli storici più brevi; possibile asciugatura più rapida, non una misura di umidità.'
        elif step == 2 and target < current:
            reason = f'{early} rinvii seguiti da annaffiature anticipate indicano un ritmo più corto.'
        elif late and not honoured:
            reason = 'I ritardi senza rinvio non accelerano l’apprendimento.'
        else:
            reason = 'Variazione prudente.'
        explanation = f'Le ultime cure indicano circa {median} giorni tra le annaffiature. Rinvii onorati: {honoured}, anticipati: {early}, ritardi senza rinvio: {late}. {reason} Variazione: {learned-current:+d} giorni.'
    return {'completedWaterings': len(recent), 'observedIntervalDays': median, 'baselineIntervalDays': baseline, 'learnedIntervalDays': learned, 'adaptiveStepDays': step, 'maxAdaptiveStepDays': max_step, 'experience': experience, 'honoredPostponements': honoured, 'honoredPostponementCycles': honoured_cycles, 'earlyPostponements': early, 'earlyWaterings': early_water, 'inferredEarlyWaterings': inferred_early, 'medianDeferredDays': evidence['medianDeferredDays'], 'lateGapsWithoutPostponement': late, 'confidence': min(1, n/6), 'explanation': explanation, 'updatedAt': iso(now())}

def evidence(declared, reason):
    signals = ['dati insufficienti', 'non ci sono dati sufficienti', 'non abbiamo dati sufficienti', 'mancano dati', 'mancano informazioni', 'mantengo gli intervalli', 'manteniamo gli intervalli', 'mantenere gli intervalli', 'continuiamo con gli intervalli']
    return declared is True and not any(s in normalize(reason) for s in signals)

def plant_view(plant, zone, version, product=None, language='it', experience='intermedio'):
    from .treatments import treatment_view
    from .health import assess
    return {**plant, '_version': version, '_schedule': schedule(plant, zone, language=language), '_actions': pending_actions(plant,zone,product=product,language=language), '_treatments': [treatment_view(plant,p,ZoneInfo(zone)) for p in plant.get('treatmentPlans') or []], '_learning': learning(plant, stable_water(plant), zone, language, experience), '_health': assess(plant, zone, language=language)}


def uses_watering(product):
    if not product:
        return True
    method = normalize(product.get('applicationMethod') or '')
    if any(term in method for term in ['foglia', 'foliar', 'spruzz', 'nebulizz']):
        return False
    if any(term in method for term in ['annaff', 'irrig', 'dilui', 'sciogl', 'disciol']):
        return True
    return (product.get('form') or 'Liquido') in {'Liquido', 'Polvere'}


def most_recent_occurrence(first, interval, tz, at):
    """PlantStore.swift CareScheduleProjection.mostRecentOccurrence, calendar days."""
    interval = max(1, interval)
    if first >= at:
        return first
    local = first.astimezone(tz)
    elapsed = (at.astimezone(tz).date() - local.date()).days
    result = local + timedelta(days=max(0, elapsed // interval) * interval)
    while result + timedelta(days=interval) <= at:
        result += timedelta(days=interval)
    return result


def action_reason(plant, kind, interval, product=None, language='it'):
    english = language == 'en'
    plan = plant.get('adaptivePlan') or {}
    if plant.get('carePlanMode') == 'Manuale':
        return (f"Manual interval chosen by you: every {interval} days." if english
                else f"Intervallo manuale scelto da te: ogni {interval} giorni.")
    if kind == 'water' and plant.get('carePlanMode') == 'AI':
        reason = str(plan.get('revisionReason') or '').strip()
        parts = [str(plan.get('seasonName') or '').strip()]
        if plan.get('revisionSource') == 'AI' and reason:
            parts.append(f"AI: {reason}")
        else:
            parts.append('AI plan awaiting analysis.' if english else 'Piano AI in attesa di analisi.')
        return ' · '.join(p for p in parts if p)
    if kind == 'water':
        if plan:
            learning = plan.get('careLearning') or {}
            if learning.get('explanation'):
                return f"{plan.get('seasonName','')} · {learning['explanation']}"
            return (f"{plan.get('seasonName','')} · {plan.get('placement','')} · climate of {plan.get('locationName','')}." if english
                    else f"{plan.get('seasonName','')} · {plan.get('placement','')} · clima di {plan.get('locationName','')}.")
        return 'Frequency based on the plant profile.' if english else 'Frequenza basata sul profilo della pianta.'
    if kind == 'fertilize':
        if product:
            dose = product.get('dosage') or plant.get('fertilizerDose') or ''
            return (f"{product.get('name','')} · {dose} · every {interval} days." if english
                    else f"{product.get('name','')} · {dose} · ogni {interval} giorni.")
        return ('Species nutritional cycle, reduced during resting periods.' if english
                else 'Ciclo nutrizionale della specie, ridotto nei periodi di riposo.')
    return {
        'rotate': ('Regular rotation encourages even growth towards the light.' if english
                   else 'Una rotazione regolare favorisce una crescita uniforme verso la luce.'),
        'repot': ('Check roots, drainage and stability before repotting.' if english
                  else 'Controlla radici, drenaggio e stabilità prima di rinvasare.'),
        'prune': ('Periodic check for dry leaves, weak branches and new growth.' if english
                  else 'Controllo periodico di foglie secche, rami deboli e nuova crescita.'),
        'inspect': ('Check leaves, pests, soil moisture and signs of stress.' if english
                    else 'Verifica foglie, parassiti, umidità del terreno e segni di stress.'),
        'progress': ('Add photos, height, new growth and health to the plant diary.' if english
                     else 'Aggiungi foto, altezza, nuova crescita e salute al diario della pianta.'),
        'move': ('Physical move recorded in the history.' if english
                 else 'Spostamento fisico registrato nella cronologia.'),
        'treatment': ('Treatment applied and recorded in the history.' if english
                      else 'Trattamento applicato e registrato nella cronologia.'),
        'planUpdate': ('Care plan change recorded in the history.' if english
                       else 'Modifica del piano di cura registrata nella cronologia.'),
    }.get(kind, '')

def pending_actions(plant, zone='Europe/Rome', at=None, product=None, language='it'):
    tz = ZoneInfo(zone)
    at = at or now()
    result = []
    for action in schedule(plant, zone, at, language):
        if not action.get('treatmentPlanID'):
            due = most_recent_occurrence(parse(action['dueDate']), action['intervalDays'], tz, at)
            action = {**action, 'dueDate': iso(due), 'daysUntil': (due.astimezone(tz).date() - at.astimezone(tz).date()).days}
        action = {**action, 'id': action['id'] + ':' + action['dueDate'], 'includesFertilizing': False}
        action['reason'] = action.get('reason') or action_reason(plant, action['kind'], action['intervalDays'], product, language)
        result.append(action)
    if uses_watering(product):
        raw_feed=next((a for a in schedule(plant,zone,at,language) if a['kind']=='fertilize'),None)
        for a in result:
            if a['kind']=='water':
                a['canIncludeFertilizing']=bool(raw_feed and (parse(raw_feed['dueDate']).astimezone(tz).date()<=at.astimezone(tz).date() or parse(raw_feed['dueDate']).astimezone(tz).date()==parse(a['dueDate']).astimezone(tz).date()))
        water = next((a for a in result if a['kind'] == 'water'), None)
        feed = next((a for a in result if a['kind'] == 'fertilize'), None)
        if water and feed and parse(water['dueDate']).astimezone(tz).date() == parse(feed['dueDate']).astimezone(tz).date():
            water['includesFertilizing'] = True
            result.remove(feed)
    return sorted(result, key=lambda a: (a['dueDate'], a['kind'], a['id']))
