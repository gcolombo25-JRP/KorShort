# `skater.glb` 실사 스켈레탈 캐릭터 적용 가이드

`src/visual/GlbSkaterLoader.ts`는 앱 시작 시 `public/models/skater.glb`를 자동 탐색합니다.
파일이 없으면 내장 인체 리그(`SkaterRigBuilder`)로 폴백하며, 파일이 배치되면 즉시 스켈레탈 메시(`SkinnedMesh`)와 `AnimationMixer` 블렌드 트리로 전환됩니다.

## 1. 파일 배치 경로
- `public/models/skater.glb` (Vite 빌드 시 `/models/skater.glb`로 서빙)
- 기준 높이: 약 `1.70m ~ 1.75m`, 정면 방향: `+Z`, 위쪽: `+Y`

## 2. 권장 애니메이션 클립 이름 (6종)
클립 이름에 아래 키워드가 포함되면 자동 매핑됩니다(대소문자 무관):
1. `ready` (또는 `idle`, `stance`): 스타트 대기 자세
2. `dash` (또는 `start`, `sprint`): 스타트 대시 빠른 피치
3. `stride` (또는 `skate`, `straight`): 직선 가속 스트라이드
4. `glide` (또는 `aero`, `coast`): 저속/에어로 롱 스트라이딩 활주
5. `crossover` (또는 `corner`, `turn`): 코너 크로스오버
6. `cheer` (또는 `victory`, `finish`): 500m 완주 환호

## 3. 지원 본(Bone) 이름 (Mixamo / Blender 표준)
- 상체/머리: `Hips`, `Spine`, `Spine1`, `Head`
- 왼팔 (빙판 짚기 IK 자동 연결): `LeftArm`, `LeftForeArm`, `LeftHand` (또는 `mixamorigLeftArm` 등 접두사 포함 지원)
- 양발 (빙판 궤적 & 접지 클램프): `LeftFoot` / `LeftToeBase`, `RightFoot` / `RightToeBase`
