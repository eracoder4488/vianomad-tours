# Tour structure research (2026-12-13)
Status: research for discussion. Not approved. Sources are operator pages fetched by a research agent; none is an official government source.

## Fields real operators show
- Route: start/end, ordered stops, overnight place per day, nights per place ("Bishkek 2, Jergalan 1, Osh 2" — Advantour), km/hours per day (Kalpak), walking km/elevation/camp altitude (Intrepid, Exodus), static route map + one-line route strip.
- Dates: fixed departures with status (Available, N spaces left, Guaranteed, Full) and/or private any-date within a season window.
- Pricing: "from" price; price per departure (changes by year); price per person by group size; hotel tier (Standard/Comfort/Premium); single supplement; deposit + balance terms; currency (USD); no explicit high/low season multiplier seen.
- Accommodation type + nights per type (hotel / guesthouse / yurt camp / tent), named property "or similar", sharing basis.
- Transport; activity level (graded scale); max altitude; group min/max; age limits; meals B/L/D; inclusions/exclusions; optional extras with prices; extensions; visa note; permits; best time; guide type/language; insurance; terms; reviews.

## Seasonal pricing UI examples
- Departures list with price + status: https://kalpak-travel.com/tour/multi-ethnic-kyrgyzstan/ ; https://www.gadventures.com/trips/kyrgyzstan-kazakhstan-nomadic-adventure/AYBC/ (month calendar) ; https://www.responsibletravel.com/holiday/14816/kyrgyzstan-holiday-small-group (by year)
- Group size × hotel tier matrix + season line: https://www.advantour.com/kyrgyzstan/tours/cultural-tour7.htm
- Group-size list + "any date June–mid-September" + enquiry: https://kyrgyzstan-tourism.com/tours/express-lake-song-kol-tour/

## Kyrgyzstan practicalities (commercial sources, conflicting)
- Border-zone permits (e.g. Kel-Suu/Kok-Kiya, Chatyr-Kul, Khan Tengri, Enilchek, Lenin Peak): reported as electronic, issued by the State Border Service; cost and lead time differ by source ($20–60, 3–15 working days). https://tours.too.kg/permit ; https://hikingkyrgyzstan.com/blog-about-kyrgyzstan/border-zone-permit ; https://visitkarakol.com/permits
- Song-Kul camps/road: June–mid-September per one operator; other dates exist (unverified).
- Snow possible above 3,000 m even in summer (Kalpak).

## Proposed data model (draft)
Tour { slug, title, themes[], chapters[], summary, route: Stop[], days: Day[], season: {from,to}[], departures: Departure[], private: boolean, priceBands: PriceBand[], deposit, singleSupplement, accommodation[], transport[], activityLevel, maxAltitudeM, group {min,max}, minAge, meals, included[], excluded[], extras[], permits {required, zones[], leadDays}, visaNote, guide, terms, reviews? }
Stop { place, region, lat, lon, nights, photo }
Day { n, title, from, to, km?, hours?, overnight, altitudeM?, meals }
Departure { start, end, status, priceUsd }
PriceBand { from, to, tier?, perPersonByGroupSize: {size,usd}[] }
Never invent any value; unknown fields are hidden or "on enquiry".
