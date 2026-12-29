from datetime import timedelta

from sqlalchemy import and_, false, func, or_
from sqlalchemy.orm import Session

from app.models import Job

OPEN_DAYS = 3


def is_open(db: Session):
    """Keep jobs seen within OPEN_DAYS of the latest scrape of the same source."""
    latest = db.query(Job.source, func.max(Job.scraped_at)).group_by(Job.source).all()
    rules = [
        and_(Job.source == source, Job.scraped_at >= last_seen - timedelta(days=OPEN_DAYS))
        for source, last_seen in latest
    ]
    return or_(false(), *rules)