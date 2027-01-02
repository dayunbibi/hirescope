import re

import httpx

from app.normalize import detect_experience_level, extract_skills, is_toronto_relevant, parse_iso_datetime, to_int
from app.scrapers.base import NormalizedJob, Scraper

API_URL = "https://remoteok.com/api"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; HireScopeBot/1.0)"}

# Remote jobs that someone in Toronto can apply for
_OPEN_TO_CANADA = ["canada", "north america", "worldwide", "anywhere"]

# RemoteOK lists every kind of job, so keep only developer and data roles
_TECH_TITLE = re.compile(
    r"\b(developer|engineer|programmer|software|devops|sre|full[- ]?stack|front[- ]?end|back[- ]?end"
    r"|data (scientist|analyst)|machine learning)\b",
    re.IGNORECASE,
)


def _is_open_to_canada(location: str) -> bool:
    return any(place in location.lower() for place in _OPEN_TO_CANADA)


class RemoteOkScraper(Scraper):
    source_name = "remoteok"

    def fetch_raw(self) -> list[dict]:
        try:
            resp = httpx.get(API_URL, headers=HEADERS, timeout=15)
        except httpx.HTTPError as error:
            print(f"RemoteOK request failed: {error}")
            return []
        if resp.status_code != 200:
            print(f"RemoteOK returned status {resp.status_code}")
            return []
        data = resp.json()
        # First element is a legal/metadata notice, not a job.
        return [job for job in data if isinstance(job, dict) and job.get("id")]

    def normalize(self, raw_jobs: list[dict]) -> list[NormalizedJob]:
        normalized: list[NormalizedJob] = []
        for job in raw_jobs:
            tags = job.get("tags") or []
            location = job.get("location") or ""
            description = job.get("description") or ""
            title = job.get("position") or ""
            if not _TECH_TITLE.search(title):
                continue
            if not is_toronto_relevant(location, " ".join(tags)):
                if not _is_open_to_canada(location):
                    continue
                # "Remote" puts the job on the Remote station of the line map
                location = f"Remote, {location}"
            normalized.append(
                NormalizedJob(
                    company_name=job.get("company", "Unknown"),
                    title=title,
                    location=location or "Remote, Canada",
                    work_type="Remote",
                    experience_level=detect_experience_level(title),
                    skills=extract_skills(f"{title} {' '.join(tags)} {description}"),
                    salary_min=to_int(job.get("salary_min")),
                    salary_max=to_int(job.get("salary_max")),
                    posted_at=parse_iso_datetime(job.get("date")),
                    source=self.source_name,
                    source_url=job.get("url", ""),
                    external_id=str(job.get("id")),
                )
            )
        return normalized