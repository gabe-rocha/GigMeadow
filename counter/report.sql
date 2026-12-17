-- Run once when provisioning a fresh D1 binding. These objects already exist in production.
CREATE TABLE IF NOT EXISTS hits (
  day TEXT, event TEXT, channel TEXT, post TEXT, page TEXT, n INTEGER NOT NULL,
  PRIMARY KEY(day,event,channel,post,page)
) WITHOUT ROWID;

CREATE VIEW IF NOT EXISTS last_seven_days AS
SELECT channel, post,
  SUM(CASE WHEN event='view' THEN n ELSE 0 END) AS views,
  SUM(CASE WHEN event='aitraining' THEN n ELSE 0 END) AS referral_jobs,
  SUM(CASE WHEN event='opentrain' THEN n ELSE 0 END) AS direct_jobs,
  SUM(CASE WHEN event='directory' THEN n ELSE 0 END) AS directory
FROM hits
WHERE channel<>'qa' AND day>=date('now','-6 days')
GROUP BY channel,post ORDER BY views DESC;

-- This is the only statement needed for ongoing reporting.
SELECT * FROM last_seven_days;
