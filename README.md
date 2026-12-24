# LM27 안드로이드 앱 (오프라인 전용)

LM27 웹 게임을 Capacitor로 감싸 안드로이드 APK로 만드는 프로젝트입니다. 게임 레포는 읽기만 하고 고치지 않습니다.

## 하는 일
- **라이브 서버 차단 · 정식 사이트 설정** (`app-src/lm27app-guard.js`): 정식 사이트(lm27.party)처럼 판타지 모드 · v3 경기 엔진을 켜고(`LM_BETA` · `LM_SITE`), 앱 안에서만 lm27.party · workers.dev · Supabase로 가는 연결(fetch · WebSocket · XHR · sendBeacon)을 모두 막습니다.
- **서버 기능 끄기 + 기기 저장** (`app-src/lm27app.js`): 로그인 · 클라우드 세이브 · 온라인 대련 · 접속자 수를 끄고 로그인 버튼 · 로그인 공지 · 랭킹 버튼을 숨기며, 설정 › 데이터에 **기기에 저장** · **기기에서 불러오기**를 더합니다. 저장 파일은 앱 전용 공간(`DATA/saves/*.lm27`)에 남고, 앱을 지우면 함께 지워집니다. 형식은 게임의 세이브 백업(`LM27B1:`)과 같습니다.
- 웹사이트에서 열면 두 스크립트는 아무것도 하지 않습니다(Capacitor 앱 안에서만 켜짐).

## 빌드
필요한 것: Node.js, JDK 21, Android SDK (Platform 36, Build-Tools 35/36).

```bash
npm install
./prepare.sh /path/to/League-maneger-27     # 게임 파일을 www/로 복사하고 앱 스크립트 2개를 index.html에 끼움
npx cap sync android
echo "sdk.dir=/path/to/android-sdk" > android/local.properties
(cd android && ./gradlew assembleDebug)     # → android/app/build/outputs/apk/debug/app-debug.apk
```

- 앱 ID `party.lm27.app`, 화면 가로 고정(`sensorLandscape`).
- `@capacitor/filesystem`은 8.x를 씁니다. 9.x는 이 프로젝트의 Android Gradle Plugin 8.13과 맞지 않아 빌드가 실패합니다.
- 만든 APK는 테스트용(디버그)입니다. 스토어에는 서명된 AAB가 필요합니다.

## 배포용 · 제작용 두 앱

같은 코드로 두 앱을 만든다. 패키지가 달라 한 기기에 나란히 설치되고, 기기 저장 데이터도 따로다.

| | 배포용 (share) | 제작용 (dev) |
|---|---|---|
| 패키지 | `party.lm27.app` | `party.lm27.app.dev` |
| 앱 이름 | `android/app/src/main/res/values/strings.xml` | `android/app/src/dev/res/values/strings.xml` |
| 아이콘 | `android/app/src/main/res/mipmap-xxxhdpi/` | `android/app/src/dev/res/mipmap-xxxhdpi/` (DEV 띠) |
| 시작 화면 | `android/app/src/main/res/drawable*/splash.png` | `android/app/src/dev/res/drawable*/splash.png` |
| 릴리스 태그 · 파일 | `v<버전>` · `LM27-<버전>.apk` | `dev-v<버전>` · `LM27-dev-<버전>.apk` |

패키지 이름: 배포용은 `android/app/build.gradle`의 `defaultConfig › applicationId`, 제작용은 그 뒤에 `productFlavors › dev › applicationIdSuffix`가 붙는다 (제작용만 통째로 바꾸려면 dev 안에 `applicationId "..."`). 워크플로의 "종류"를 share / dev로 따로 실행하면 두 앱을 각자의 버전으로 진행할 수 있다. 로컬 빌드: `./gradlew assembleShareRelease assembleDevRelease`

아이콘은 종류마다 그림 두 장만 바꾸면 된다 (작은 화면용은 안드로이드가 줄여서 쓴다):
- `mipmap-xxxhdpi/ic_launcher_foreground.png` 432×432, 투명 배경, 그림은 가운데 약 264×264 안에 (안드로이드 8.0 이상, 모양은 기기가 둥글게 · 네모로 자름)
- `mipmap-xxxhdpi/ic_launcher.png` 192×192, 배경까지 그린 완성 아이콘 (안드로이드 7.x용)
- 배경색: `android/app/src/main/res/values/ic_launcher_background.xml`

## 자동 빌드 (원본에서 바로)

3.0.0부터 라이브는 새 구조 `next.html`(+ `next-build/game.js`)을 첫 화면으로 쓴다. `prepare.sh`도 라이브의 `build.sh`처럼 `next.html`을 `index.html`로 복사한다.

- 게임은 원본 레포 `2piece227/League-maneger-27`(라이브 lm27.party의 main)를 **읽기만** 해서 가져온다. 원본에는 아무것도 쓰지 않는다.
- 3시간마다(한국 시간 0:17 · 3:17 · 6:17 · 9:17 · 12:17 · 15:17 · 18:17 · 21:17) 원본 main이 마지막 릴리스 이후 바뀌었는지 보고 (GitHub 사정으로 조금 늦을 수 있음), 바뀌었으면 **배포용만** 빌드해 프리릴리스로 올린다. 버전 이름은 본 서버 버전(게임 `js/updates.js` 맨 위, 예: 2.0.6)과 같고, 태그는 `v2.0.6`. 같은 게임 버전으로 원본 코드만 바뀌어 다시 빌드하면 태그가 `v2.0.6-<원본 커밋 7자리>`.
- 빌드 전 동작 점검 `safety/smoke.js`: 크롬에서 앱처럼 띄워 라이브 서버 요청이 없는지, 로그인 · 클라우드 · 온라인이 꺼졌는지, 기기 저장 → 불러오기가 되는지 본다. 하나라도 어긋나면 멈춘다.
- 빌드 전 자동 점검 `safety/check.sh`: 처음 보는 외부 주소가 게임 코드에 생기거나, 앱이 끄는 게임 코드(로그인 · 클라우드 세이브 · 온라인 · 공지 · 백업)가 바뀌면 멈춘다. 멈추면 Actions 탭에 빨간 실패로 남는다. 확인 후 괜찮은 주소는 `safety/known-hosts.txt`에 추가.
- 원본이 비공개로 바뀌면 원본을 읽지 못해 실패한다. GitHub는 60일 동안 레포에 활동이 없으면 예약 실행을 멈춘다 (Actions 탭에서 다시 켜기).

## 디스코드 알림

릴리스가 올라가면 관리자 채널에 "LM27 APK 빌드" 이름으로 버전과 배포용 APK 바로 받기 링크만 올린다 (릴리스 페이지 링크는 보내지 않음). 알림만 시험하려면 Run workflow에서 notify_only를 켜고 실행 (빌드 없이 최신 배포용 링크만 다시 보냄) (자동 · 수동 빌드 모두). 쓰려면 디스코드 채널 편집 › 연동 › 웹후크에서 만든 주소를 Secret `DISCORD_WEBHOOK_URL`에 넣는다. Secret이 없으면 건너뛰고, 게시가 실패해도 릴리스는 성공으로 남는다.

## 릴리스 자동 빌드 (GitHub Actions)
Actions 탭 › **APK 빌드 · 릴리스** › **Run workflow**에서 버전(예: `0.1.1-test`)과 게임 레포 브랜치(기본 `main`)를 넣고 실행합니다. 게임 레포(`Yuzen3220/League-maneger-27`)를 읽어 APK를 빌드하고, 고정 키로 서명해 `v<버전>` 릴리스로 올립니다. 버튼을 누를 때만 실행됩니다.

### 서명 키 처음 한 번 준비 (태블릿 · 폰에서도 됨)
같은 키로 서명해야 기존 앱 위에 업데이트됩니다. 키는 GitHub 서버에서 만들고, 비밀번호로 암호화해 `signing/lm27-release.jks.enc`에 넣습니다. 사람은 비밀번호 하나만 정하면 됩니다.

1. **긴 비밀번호 정하기**: 16자 이상, 영문 대소문자 · 숫자 · 기호를 섞어 길게(20자 이상 권장). 레포가 공개라 암호화된 키 파일은 누구나 받을 수 있으므로, 비밀번호가 짧으면 위험합니다. 비밀번호 관리자(구글 · 삼성 패스 등)에 저장해 두세요. **잃어버리면 이후 버전은 업데이트가 안 됩니다.**
2. 레포 **Settings › Secrets and variables › Actions › New repository secret**: Name `LM27_KEY_PASS`, Secret에 1번 비밀번호.
3. **Actions › 서명 키 만들기 (처음 한 번) › Run workflow**. 1분쯤 뒤 `signing/lm27-release.jks.enc`가 레포에 추가됩니다. 이미 키가 있으면 새로 만들지 않습니다.
4. 이제 **APK 빌드 · 릴리스**를 실행하면 이 키로 서명합니다.

컴퓨터에서 직접 만든 키를 쓰려면 대신 Secrets `LM27_KEYSTORE_B64` · `LM27_KEYSTORE_PASSWORD` · `LM27_KEY_ALIAS` · `LM27_KEY_PASSWORD`를 넣으세요(이 4개가 있으면 그쪽을 먼저 씁니다).

- 버전 코드는 `1000 + 실행 번호`라 실행할 때마다 커집니다. (1000부터라 레포를 새로 만들어 옮겨도 예전 설치 위에 덮어 설치됩니다)
- `v0.1.0-test`는 다른 임시 키로 서명됐으므로, 이 워크플로로 만든 버전으로 넘어갈 때 한 번은 앱을 지우고 다시 설치해야 합니다(기기 저장도 지워지니 먼저 세이브 백업 › 코드 복사로 옮겨 두기).

## 앱 안 업데이트

- 앱을 켜고 7초쯤 뒤, 이 레포의 GitHub 릴리스에서 새 버전을 한 번 확인합니다 (라이브 서버와 관계없음 · 인터넷이 없으면 조용히 넘어감).
  - 배포용 앱은 `v…` 릴리스만, 제작용 앱은 `dev-v…` 릴리스만 봅니다. 릴리스 본문 맨 끝의 `<!-- lm27-update {...} -->` 줄(워크플로가 넣음)의 버전 코드가 설치된 앱보다 크면 알림.
- **🎉 신규 업데이트를 찾았습니다!** › **지금 받기** → 앱 안에서 진행률을 보며 받고 → 안드로이드 설치 화면 → **업데이트**. 저장한 게임은 그대로.
  - 처음 한 번은 "LM 27이 앱을 설치하도록 허용" 설정이 열립니다 (권한 `REQUEST_INSTALL_PACKAGES`). 설치 확인은 언제나 사용자가 누릅니다.
- 설정 › 데이터 › **앱 업데이트 확인**으로 직접 확인할 수도 있습니다.
- 확인할 레포 주소는 빌드할 때 그 레포(`github.repository`)로 정해집니다. 레포를 옮기면 옮긴 뒤 빌드한 앱부터 새 레포를 봅니다.
- 코드: `android/app/src/main/java/party/lm27/app/LMUpdatePlugin.java` (받기 · 설치 화면), `app-src/lm27app.js`의 4번 (확인 · 창)
