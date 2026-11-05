# 랭킹 카테고리 적합성 수정 — 2026-11-05

SNS 랭킹 포스트(“TOP 3 …”) 시작 전, 같은 몇 개 제품이 무관한 고민 리스트를 독식하던 문제 수정.

## 원인 3가지
1. **성분 점수가 미량 성분까지 전부 합산** (합 6에서 만점). 성분표가 긴 제품은 6개 고민 모두 100점 → BANOBAGI 여드름 마스크가 안티에이징·미백·민감 1위.
2. **제품명이 말하는 용도를 무시**. "Acne" 제품도 성분만 맞으면 안티에이징 배정. 거의 모든 제품이 4~6개 고민에 들어감.
3. **성분 필터가 부분문자열 매칭**. 성분표 어디에 있든, 미량이든 통과 → 레티닐팔미테이트 미량인 스네일젤이 /retinol 1위, 자외선차단제 Ethylhexyl Salicylate가 살리실산으로 잡힘.
4. (추가) 같은 제품의 사이즈 변형(40ml/7ml 사셰)이 한 리스트에 두 칸.
5. (서플리먼트) 비타민C 1000mg+아연 제품을 "아연 1000mg"으로 계산해 지성 리스트 1위, 비타민C(여드름 효능 1)가 여드름 서플리먼트 2~5위, 면역용(Imu+) 제품이 미백·안티에이징 상위.

## 수정 (`cosmetics/concern_fit.py`, `scoring.py`, `build_master_db.py`, `web/lib/data.ts`)
- 성분 점수: 가장 강한 성분 1개 100% + 2번째 50% + 3번째 25%만 반영. **1% 라인**(첫 보존제/킬레이트제) 뒤 성분은 50% (저농도로 효과 있는 레티놀·아데노신·살리실산·HA·세라마이드·펩타이드는 예외).
- 고민 배정: 제품명이 고민을 선언하면 그 고민만 (여드름/모공/피지는 한 묶음). 선언 없으면 성분 점수 ≥55 이면서 최고점 −15 이내 고민만. 세안·필오프 등 씻어내는 제품은 이름에 없으면 미백·안티에이징 제외. 향료·산·BPO·레티노이드·알코올·멘톨·티트리 들어간 제품은 민감 제외.
- 성분 필터: INCI 항목 단위 정확 매칭. 비타민C·나이아신아마이드·HA는 제품명에 있거나 1% 라인 앞일 때만. 레티놀은 진짜 레티노이드(레티놀/레티날/HPR) 또는 이름에 레티놀이 있는 레티닐 에스터만.
- 사이즈 변형: 같은 브랜드+용량/수량/사셰 제거 이름이 같으면 리스트에서 최상위 1개만 (상품 페이지는 유지).
- 서플리먼트: 용량은 그 앞에 이름이 나온 성분에 귀속, 효능 2 미만 고민은 제외, 면역용 제품은 피부 고민을 이름에 쓰지 않으면 제외.
- 비교페이지: 기존 top-5에서 생성되던 compare URL 41개를 `compare-keep.json`에 보존 (404 방지).
- 모든 concern×filter 페이지 3개 이상 유지 확인(404 없음).

## Before / After — 각 리스트 top 3 (괄호: 점수, 리스트 크기 전→후)
| 리스트 | 순위 | Before (라이브 2026-11-05) | After |
|---|---|---|---|
| /acne (804→518) | 1 | Plantnery Tea Tree First Toner 250ml (89) | CeraVe SA Smoothing Cleanser 473ml (85) |
|  | 2 | CeraVe SA Smoothing Cleanser 473ml (87) | GRAVICH Acnelogy Corrective Serum 30ml (84) |
|  | 3 | Nu Formula Pro White Essence Lotion 150ml (86) | La Roche Posay Effaclar DUO+M 40ml (84) |
| /whitening (912→632) | 1 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | GRAVICH Melasma Corrective Serum 30ml (86) |
|  | 2 | Plantnery Yuzu Orange intense Serum 30ml (88) | HADABIREI Whitening Mask Sheet 25g (84) |
|  | 3 | Rojukiss White Poreless 5X Intensive Mask 25ml (88) | Smooth E Cream Plus White 60g (84) |
| /antiaging (470→141) | 1 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | COSRX The 6 Peptide Skin Booster Serum 150ml (79) |
|  | 2 | CLEAR NOSE UV Sun Serum SPF50+ PA++++ 80ml (87) | BANOBAGI Final Sleeping Mask White & Youth 24ml (78) |
|  | 3 | Srichand Sunlution Skin Whitening Sunscreen SPF50+ PA++++ 40 (87) | BANOBAGI Damage Skin Premium Mask 25ml (77) |
| /pores (303→238) | 1 | Plantnery Tea Tree First Toner 250ml (89) | CeraVe SA Smoothing Cleanser 473ml (85) |
|  | 2 | CeraVe SA Smoothing Cleanser 473ml (87) | GRAVICH Acnelogy Corrective Serum 30ml (84) |
|  | 3 | Srichand Sunlution Acne Care Sunscreen SPF50+ PA++++ 40ml (86) | La Roche Posay Effaclar DUO+M 40ml (84) |
| /oilcontrol (238→136) | 1 | Plantnery Tea Tree First Toner 250ml (89) | GRAVICH Acnelogy Corrective Serum 30ml (84) |
|  | 2 | Srichand Sunlution Acne Care Sunscreen SPF50+ PA++++ 40ml (86) | La Roche Posay Effaclar DUO+M 40ml (84) |
|  | 3 | Srichand Sunlution Acne Care Sunscreen SPF50+ PA++++ 7ml sac (85) | MizuMi B3 Acne Concentrate Serum 6g (82) |
| /sensitive (801→143) | 1 | CeraVe Moisturising Lotion 473ml (96) | CeraVe Moisturising Lotion 473ml (96) |
|  | 2 | Bifesta Micellar Cleansing Water Acne Refill 360ml (93) | CeraVe Foaming Cleanser 473ml (91) |
|  | 3 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | FIF by Faith in Face Cica5 Truly Soothing Cleansing Water 50 (90) |
| /antiaging/retinol (41→22) | 1 | Smooto Aloe-E Snail Bright Gel 50ml (83) | Rojukiss Phyto Retinol Firm & Smooth Cream 50ml (76) |
|  | 2 | Mediheal Vitamide Brightening Pad 180ml [100 Pads] (78) | GRAVICH Max Retinal Youthless New Gen Serum 30ml (74) |
|  | 3 | Rojukiss Phyto Retinol Firm & Smooth Cream 50ml (76) | Hada Labo Aging Care Cream 50g (73) |
| /whitening/vitamin-c (250→83) | 1 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | HADABIREI Whitening Mask Sheet 25g (84) |
|  | 2 | Plantnery Yuzu Orange intense Serum 30ml (88) | CLEAR NOSE Vitamin C Complex Cleanser 150ml (82) |
|  | 3 | Rojukiss White Poreless 5X Intensive Mask 25ml (88) | Rojukiss Gluta Vit C Brightening Serum 15ml (80) |
| /antiaging/vitamin-c (239→21) | 1 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | SKINTIFIC Retinol Skin Renewal Serum 20ml (71) |
|  | 2 | Srichand Sunlution Skin Whitening Sunscreen SPF50+ PA++++ 40 (87) | GRAVICH Feruric Pro C Concentrate Serum 30ml (70) |
|  | 3 | BANOBAGI Final Sleeping Mask White & Aqua 24ml (87) | Medi Answer Vita Collagen Mask [37g x 5 Sheets] (70) |
| /antiaging/hyaluronic-acid (262→33) | 1 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | BANOBAGI Damage Skin Premium Mask 25ml (77) |
|  | 2 | BANOBAGI Final Sleeping Mask White & Aqua 24ml (87) | Rojukiss Phyto Retinol Firm & Smooth Cream 50ml (76) |
|  | 3 | Nu Formula Pro White Essence Lotion 150ml (86) | GRAVICH Max Retinal Youthless New Gen Serum 30ml (74) |
| /sensitive/hyaluronic-acid (467→34) | 1 | CeraVe Moisturising Lotion 473ml (96) | CeraVe Foaming Cleanser 473ml (91) |
|  | 2 | Bifesta Micellar Cleansing Water Acne Refill 360ml (93) | Smooto Hya Ceramide Moisture Barrier Booster Serum 40g (84) |
|  | 3 | BANOBAGI Vita Genic Jelly Mask Acne 26ml (92) | Naturista White Tea Facial Essence 220ml (83) |
| 서플리먼트 acne (24→1) | 1 | Medita Zinc Gluconate 75 Mg 21 Capsules (69) | Medita Zinc Gluconate 75 Mg 21 Capsules (69) |
|  | 2 | BLACKMORES Bio C Acerola Plus 1500mg [40 Tablets] (60) | — |
|  | 3 | SWISSE C Acerola Plus 2000mg Chewable 60 Tablets (60) | — |
| 서플리먼트 whitening (26→17) | 1 | BLACKMORES Bio C Acerola Plus 1500mg [40 Tablets] (87) | BLACKMORES Bio C Acerola Plus 1500mg [40 Tablets] (87) |
|  | 2 | SWISSE C Acerola Plus 2000mg Chewable 60 Tablets (87) | SWISSE C Acerola Plus 2000mg Chewable 60 Tablets (87) |
|  | 3 | BLACKMORES Bio C 1000mg Daily Imu+ [120 Tablets] (86) | Tomin Vitamin C 1000mg Plus Vitamin D And Zinc 60 Capsules (85) |
| 서플리먼트 antiaging (26→17) | 1 | BLACKMORES Bio C Acerola Plus 1500mg [40 Tablets] (87) | BLACKMORES Bio C Acerola Plus 1500mg [40 Tablets] (87) |
|  | 2 | SWISSE C Acerola Plus 2000mg Chewable 60 Tablets (87) | SWISSE C Acerola Plus 2000mg Chewable 60 Tablets (87) |
|  | 3 | BLACKMORES Bio C 1000mg Daily Imu+ [120 Tablets] (86) | Tomin Vitamin C 1000mg Plus Vitamin D And Zinc 60 Capsules (85) |
| 서플리먼트 oilcontrol (4→0) | 1 | Tomin Vitamin C 1000mg Plus Vitamin D And Zinc 60 Capsules (58) | — |
|  | 2 | Medita Zinc Gluconate 75 Mg 21 Capsules (56) | — |
|  | 3 | Tomin Vitamin C 1000mg Plus Quercetin Vitamin D3 And Zinc 30 (53) | — |

## 남은 한계
- **서플리먼트 미백/안티에이징은 여전히 비타민C 정제**: 이름에 mg 용량이 있는 성분이 비타민C·글루타·아연뿐이고, 콜라겐 13종은 이름에 용량이 없어 채점 불가. 콜라겐 용량 수집이 다음 과제.
- 서플리먼트 여드름은 1개(아연)만 남음 — 근거 있는 제품이 그것뿐.
- 이름 키워드는 영어/태국어 정규식 — 새 마케팅 용어는 놓칠 수 있음.
