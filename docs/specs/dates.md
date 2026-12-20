# Spec: Dates and time zones

Part of the spec: see `docs/spec.md` for the summary and the index.

- Every date and time is worked out in the time zone of the record it belongs to (see each record's area file). US Eastern is America/New_York, which follows daylight saving.
- "Today", "overdue", "late" and the actual close date set on Won or Lost all use that time zone.
- Every date or time on screen shows its time zone, using the browser's short name for the zone. US zones and London show letters, for example "Dec 10, 2026 EST" or "Dec 10, 2026, 3:15 PM GMT". The others show an offset, for example "Dec 10, 2026 GMT+5:30".
- The top bar shows today's date in US Eastern, for example "December 19, 2026". On phones, the date is beside the Dashboard title instead. It is the one date shown without its time zone. It is worked out again each time someone changes page.
- Changing an organization's time zone, or a contact's organization, changes how its records' dates are worked out from then on. Stored dates are not changed.
