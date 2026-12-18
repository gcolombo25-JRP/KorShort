# KorShort (코리아 숏트랙) — 세션 인계서

## 1. 프로젝트 및 배포 현황
- **로컬 경로**: `D:\DVSProject\Games\ShortTrack`
- **GitHub**: `https://github.com/gcolombo25-JRP/KorShort` (`main` 브랜치)
- **배포 URL (HTTPS)**: `https://korshort.pages.dev` (Cloudflare Pages, `npm run build` → `dist`)
- **로컬 실행**: PowerShell에서 `npm.cmd run dev` (ExecutionPolicy 때문에 `npm.ps1` 대신 `npm.cmd` 사용)
- **필수 규칙**: [GEMINI.md](file:///D:/DVSProject/Games/ShortTrack/GEMINI.md) 및 [DESIGN_SPEC.md](file:///D:/DVSProject/Games/ShortTrack/docs/DESIGN_SPEC.md) 준수 (모든 파일 300줄 이하, `ISkaterInputProvider` 추상화 유지, 큰 기능 전 Implementation Plan 승인 필수).

---

## 2. 현재 구현 완료 범위 (Phase 1 ~ Phase 2D)
- **입력 & 센서 코어**:
  - `src/input/ISkaterInputProvider.ts`
  - `src/input/LocalGyroInputProvider.ts` (모바일 자이로 + iOS 권한 요청)
  - `src/input/KeyboardInputProvider.ts` (`A/D` 기울기, `J/L` 교차, `Shift` 낮추기, `Space` 런지)
  - `src/input/VirtualPhoneInputProvider.ts` & `src/ui/VirtualPhonePanel.ts` (PC 마우스 가상 폰 조작 + 3D 미니 폰 + `R/P/Y` 수치 + 리듬/Waggle 테스트)
  - `src/input/DemoInputProvider.ts` (밸런스 테스트용 자동 주행)
  - `src/math/SensorMathProcessor.ts` (쿼터니언 기반 Roll/Yaw 독립 분리, Waggle 방지)
- **트랙 & 물리**:
  - `src/physics/TrackModel.ts` (111.12m ISU 표준 반시계방향 좌회전 타원 트랙)
  - `src/physics/SkaterPhysics.ts` (`ready` 스타트 대기 → `startDash` 빠른 피치 출발 → `racing` 긴 활주, 코너 스위트 스팟 및 슬립 아웃)
- **3D 비주얼 & HUD**:
  - `src/visual/SkaterRigBuilder.ts` (1.12배 성인 비율 다관절 리그, 왼손 에폭시 손가락 팁 3개)
  - `src/visual/SkaterVisualController.ts` (직선/스타트/코너 모션 & 손가락 짚기 제어)
  - `src/visual/IceEffectsController.ts` (양발 궤적 + 손끝 궤적 + 얼음 파편 파티클)
  - `src/visual/TrackSceneBuilder.ts` (30m×60m 빙판 + 스타트 라인 `s=0.2m` + 결승선 `s=20m`)
  - `src/camera/CameraRigController.ts` (Horizon Lock + `시점: 추적` / `시점: 발동작` 토글)
  - `src/ui/DebugHud.ts` (실시간 튜닝 패널, 가로 고정, 데모/가상폰 토글)
- **DB 스키마 초안**: `supabase/schema.sql` (`korshort` 전용 스키마, 미연결 상태)

---

## 3. 미해결 과제 (새 채팅창 최우선 작업)
1. **코너링 크로스오버 스텝 정밀 수정 (`SkaterVisualController.ts`)**
   - 현재 코너 구간에서 오른발이 왼발 앞을 넘어 안쪽(왼쪽)으로 짚고 왼발이 바깥쪽으로 밀어내는 **실제 쇼트트랙 크로스오버 동작**이 시각적으로 어색함.
   - `Object3D.lookAt` 좌표계(`+Z` 정면, `+Y` 위, `+X` 왼쪽) 기준으로 관절 회전 부호와 타이밍(지지·교차·회수 페이즈)을 재검증하고, **브라우저 스크린샷/실행 확인**을 통해 자연스러운 코너링 스텝 완성 필요.
2. **코너 손가락 빙판 짚기(Finger-Touch IK) 정밀화 (`SkaterVisualController.ts` + `SkaterRigBuilder.ts`)**
   - 코너에서 속도가 높거나 기울기가 가파를 때 왼손 에폭시 손가락 끝이 **실제로 빙판(`y ≈ 0.02m`)에 정확히 닿지 않고 떠 보이거나 각도가 어색한 문제** 해결.
   - 단순 각도 보간 대신 빙판 높이(`y = 0.02m`) 기준 **해석적 2관절 팔 IK(어깨–팔꿈치–손목)**를 계산해 기울기 각도에 무관하게 손가락 끝이 정확히 빙판에 닿도록 개선 필요.
3. **후속 로드맵**: Phase 2 잔여(사운드 마찰음, Nano Banana 3 로고/엠블럼) → Phase 3(AI 경쟁 4~6인, 충돌, 경기 규칙).
