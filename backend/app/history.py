from collections import Counter
from datetime import date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import DailyCount, Job
from app.open_jobs import is_open

# The row with this name holds the total; every other row is one skill
ALL_JOBS = "all"


def toronto_today() -> date:
    return datetime.now(ZoneInfo("America/Toronto")).date()


def save_daily_counts(db: Session, day: date) -> int:
    """Save today's open job counts. Running it again on the same day replaces them."""
    open_jobs = db.query(Job).filter(is_open(db)).all()

    counts = Counter()
    for job in open_jobs:
        counts.update(set(job.skills))
    counts[ALL_JOBS] = len(open_jobs)

    db.query(DailyCount).filter(DailyCount.day == day).delete()
    db.add_all(DailyCount(day=day, name=name, count=count) for name, count in counts.items())
    db.commit()
    return len(open_jobs)