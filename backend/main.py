from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import and_, func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import Base, engine, get_db
from app.history import ALL_JOBS, toronto_today
from app.models import Company, DailyCount, Job
from app.open_jobs import is_open
from app.schemas import CompanyOut, JobOut, TrendPoint


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="HireScope API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origin_list,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "HireScope API is running"}


def _job_to_out(job: Job) -> JobOut:
    return JobOut(
        id=job.id,
        company=job.company.name,
        title=job.title,
        location=job.location,
        workType=job.work_type,
        experienceLevel=job.experience_level,
        skills=job.skills,
        salaryMin=job.salary_min,
        salaryMax=job.salary_max,
        postedAt=job.posted_at.isoformat(),
        sourceUrl=job.source_url or None,
    )


@app.get("/jobs", response_model=list[JobOut])
def get_jobs(db: Session = Depends(get_db)):
    jobs = db.query(Job).filter(is_open(db)).order_by(Job.posted_at.desc()).all()
    return [_job_to_out(job) for job in jobs]


@app.get("/jobs/{job_id}", response_model=JobOut)
def get_job(job_id: int, db: Session = Depends(get_db)):
    job = db.get(Job, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return _job_to_out(job)


@app.get("/companies", response_model=list[CompanyOut])
def get_companies(db: Session = Depends(get_db)):
    rows = (
        db.query(
            Company,
            func.count(Job.id).label("open_jobs"),
            func.avg((Job.salary_min + Job.salary_max) / 2.0).label("avg_salary"),
        )
        .outerjoin(Job, and_(Job.company_id == Company.id, is_open(db)))
        .group_by(Company.id)
        .all()
    )
    return [
        CompanyOut(
            id=company.id,
            name=company.name,
            industry=company.industry,
            location=company.location,
            size=company.size,
            description=company.description,
            openJobs=open_jobs or 0,
            averageSalary=int(avg_salary) if avg_salary is not None else 0,
            technologies=company.technologies,
        )
        for company, open_jobs, avg_salary in rows
    ]


TREND_DAYS = 90


@app.get("/trends", response_model=list[TrendPoint])
def get_trends(db: Session = Depends(get_db)):
    since = toronto_today() - timedelta(days=TREND_DAYS)
    rows = db.query(DailyCount).filter(DailyCount.day >= since).order_by(DailyCount.day).all()

    points: dict[str, TrendPoint] = {}
    for row in rows:
        day = row.day.isoformat()
        point = points.setdefault(day, TrendPoint(day=day, total=0, skills={}))
        if row.name == ALL_JOBS:
            point.total = row.count
        else:
            point.skills[row.name] = row.count
    return list(points.values())