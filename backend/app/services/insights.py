"""User-scoped PostgreSQL aggregations over UTC calendar years."""
from datetime import datetime
from uuid import UUID

from sqlalchemy import distinct, extract, func, select
from sqlalchemy.orm import Session

from app.models.journal_entry import JournalEntry as Entry
from app.models.location import Location
from app.schemas.insights import CountItem, MonthInsight, PlaceInsight, YearInsight


def year_insights(db: Session, user_id: UUID, year: int) -> YearInsight:
    # Scope both sides of the join, including inconsistent historical data.
    base = (Entry.user_id == user_id, Location.user_id == user_id)
    current = (*base, Entry.date >= datetime(year, 1, 1), Entry.date < datetime(year + 1, 1, 1))
    city = func.nullif(func.lower(func.trim(Location.city)), "")
    category = func.nullif(func.lower(func.trim(Location.category)), "")
    mood = func.coalesce(func.nullif(func.trim(Entry.mood), ""), func.nullif(func.trim(Entry.ai_mood), ""))
    month = extract("month", Entry.date)
    year_number = extract("year", Entry.date)

    def query(*columns, criteria=current):
        return select(*columns).select_from(Entry).join(Location, Location.id == Entry.location_id).where(*criteria)

    total, places, cities, average = db.execute(query(
        func.count(Entry.id), func.count(distinct(Entry.location_id)),
        func.count(distinct(city)), func.avg(Entry.rating),
    )).one()
    previous = 0 if year == 1 else db.scalar(query(func.count(Entry.id), criteria=(
        *base, Entry.date >= datetime(year - 1, 1, 1), Entry.date < datetime(year, 1, 1)
    )))
    years = [int(value) for value in db.scalars(query(year_number, criteria=base).distinct().order_by(year_number.desc()))]
    monthly = {i: MonthInsight(month=i, memories=0) for i in range(1, 13)}
    for number, count in db.execute(query(month, func.count(Entry.id)).group_by(month)):
        monthly[int(number)].memories = count
    for number, label, count in db.execute(query(month, mood, func.count(Entry.id))
                                           .where(mood.is_not(None)).group_by(month, mood)
                                           .order_by(month, func.count(Entry.id).desc(), mood)):
        monthly[int(number)].moods.append(CountItem(label=label, count=count))

    def counts(group, display, limit=None):
        count = func.count(Entry.id)
        stmt = query(display, count).where(group.is_not(None)).group_by(group).order_by(count.desc(), display)
        if limit:
            stmt = stmt.limit(limit)
        return [CountItem(label=label, count=n) for label, n in db.execute(stmt)]

    place_name = func.lower(func.trim(Location.title))
    place_label = func.min(func.trim(Location.title))
    city_label = func.min(func.trim(Location.city))
    count = func.count(Entry.id)
    # Repeated pins with the same normalized title and city count as a named
    # place here; the KPI above counts distinct saved pin IDs instead.
    top = db.execute(query(place_label, city_label, count)
                     .group_by(place_name, city).order_by(count.desc(), place_label, city_label).limit(5))
    return YearInsight(
        year=year, available_years=years, memories=total, previous_year_memories=previous or 0,
        places=places, cities=cities, average_rating=round(float(average), 2) if average is not None else None,
        months=list(monthly.values()), moods=counts(mood, mood),
        top_places=[PlaceInsight(title=title, city=city_name or None, count=n) for title, city_name, n in top],
        top_cities=counts(city, city_label, 5), categories=counts(category, func.min(func.trim(Location.category)), 5),
    )
