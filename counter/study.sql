SELECT channel, post, page,
       SUM(CASE WHEN event='view' THEN n ELSE 0 END) AS views,
       SUM(CASE WHEN event='terac' THEN n ELSE 0 END) AS terac_clicks
FROM hits
WHERE day >= date('now','-6 days') AND channel <> 'qa'
  AND page IN ('porting','portingbr')
GROUP BY channel,post,page
ORDER BY views DESC,post,page;
