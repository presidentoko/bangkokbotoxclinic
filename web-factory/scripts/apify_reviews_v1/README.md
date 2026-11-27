# 리뷰 배치 v1 (2026-11-27)

액터: **compass/Google-Maps-Reviews-Scraper** — 계정마다 JSON 하나를 Input 탭에 붙여 넣고 Start.

대상 5,747곳, 곳당 최대 10건. 정보가 적은 페이지부터 앞 계정에 들어 있다.

| 파일 | 공급사 | 예상 리뷰 수 |
|---|---:|---:|
| acct_01.json | 1,157 | ~6,999 |
| acct_02.json | 1,913 | ~6,996 |
| acct_03.json | 1,354 | ~7,000 |
| acct_04.json | 1,323 | ~2,170 |

끝나면: 각 run 의 Storage → Dataset → Export → JSON. 파일 이름을 바꾸지 말고
(`dataset_Google-Maps-Reviews-Scraper_….json`) `data/apify_raw/2026-11-27/` 에 넣는다.
그러면 `python scripts/rebuild_master_db.py` 가 매번 읽는다 — data/reviews/ 에 두면
다음 리빌드 때 사라진다.
