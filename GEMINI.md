# KorShort (코리아 숏트랙) - Antigravity Workspace Rules

## 1. Project Identity
- Project Name: KorShort (Display Title: 코리아 숏트랙)
- Root Path: D:\DVSProject\Games\ShortTrack
- Genre: 양손 가로 파지 자이로스코프 체감형 3D 쇼트트랙 스포츠 레이싱
- Reference Spec: 항상 @docs/DESIGN_SPEC.md 를 설계 기준으로 삼는다.

## 2. Architecture & Code Constraints (Strict)
- 스파게티 코드 금지: 단일 파일이 300줄을 초과하지 않도록 책임을 분리한다.
- 입력 추상화 필수: 모든 입력은 ISkaterInputProvider 인터페이스를 통해 전달한다.
  - 추후 TV(PC/Android TV 호스트) 화면 출력 + 스마트폰 Wi-Fi UDP/WebSocket 원격 컨트롤러 확장을 위해, 물리 엔진이 직접 하드웨어 센서를 참조하지 않도록 분리한다.
- 모듈 분리 원칙:
  1) InputProviders (LocalGyroInputProvider / WifiRemoteInputProvider)
  2) SensorMathProcessor (쿼터니언 기반 Roll/Yaw 분리, 노이즈 필터링, 영점 보정)
  3) SkaterPhysics (속도, 원심력, 케이던스 추진력, 트랙·선수 충돌)
  4) SkaterVisualController (2D 블렌드 트리, 빙판 짚기 IK, 궤적·파티클)
  5) CameraRigController (지평선 고정 Horizon Lock + 코너 오프셋 추적)
  6) RaceAIManager (인코스·아웃코스 추월 및 블로킹 AI)
  7) UIManager & SoundManager
- 튜닝 파라미터 노출: 센서 감도, 데드존, 코너 임계각, 케이던스 판정 폭은 하드코딩하지 말고 반드시 Inspector 또는 별도 Config JSON/ScriptableObject로 분리한다.

## 3. Sensor & Rendering Non-Negotiables
- 축 간섭 방지: 기기를 왼쪽으로 기울인 상태(Roll)에서도 앞뒤 교차 비틀기(Yaw)가 독립 인식되도록 월드 중력 벡터 기반 쿼터니언 연산을 사용한다.
- 저각도 조작 기본값: 휴대 모드에서는 5도에서 15도 사이의 작은 손목 움직임으로 반응하게 하고, 추후 TV 원격 모드용 고각도 프리셋(15도에서 35도)을 분리 지원할 수 있게 설계한다.
- 멀미 방지: 카메라는 절대 수평(Horizon Lock)을 유지하고, 화면 내 주자 모델링만 기울인다.
- 어뷰징 방지: 단순 고속 떨기(Waggle)는 추진력이 0 또는 감속 처리되며, 일정 박자와 진폭의 활주 리듬(케이던스)만 가속으로 인정한다.

## 4. Antigravity Workflow Rules
- 큰 기능 구현 전 반드시 Implementation Plan(Artifact)을 먼저 작성해 승인을 받는다.
- 아트 에셋(UI 배지, 로고, 2D 아이콘, 텍스처)이 필요할 때 Nano Banana 3 내장 서브에이전트를 적극 활용해 투명 PNG 형태로 지정 폴더에 생성한다.
- /swarm 병렬 워커를 사용한 경우 작업 종료(teardown) 전 반드시 git status 확인 및 메인 브랜치 병합을 수행한다.
- 한 단계가 검증될 때마다 변경 파일 요약과 테스트 방법을 보고한다.