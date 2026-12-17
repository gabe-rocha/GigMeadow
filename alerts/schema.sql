-- Optional. The Worker also initializes its private binding on the first valid request.
CREATE TABLE IF NOT EXISTS alert_requests (
  email_digest TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL,
  email TEXT,
  field TEXT,
  country TEXT,
  consent_version TEXT,
  requested_at TEXT,
  CHECK (
    (status = 'pending' AND email IS NOT NULL AND field IS NOT NULL AND country IS NOT NULL
     AND consent_version IS NOT NULL AND requested_at IS NOT NULL)
    OR
    (status = 'withdrawn' AND email IS NULL AND field IS NULL AND country IS NULL
     AND consent_version IS NULL AND requested_at IS NULL)
  )
) WITHOUT ROWID;
