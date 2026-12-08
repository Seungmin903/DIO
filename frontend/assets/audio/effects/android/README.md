# Android 효과음 재생용 파일

상위 폴더의 스티커·사진·마테·메모지, 버튼 톡·인트로 필기·인트로 뿅·페이지 넘김·속지 추가/복제·저장 완료·다이어리 열기 WAV 11종 뒤에 디지털 무음만 붙여 컨테이너 길이를 1.1초로 만든다. 소리가 시작되는 위치, 원래 PCM 샘플, 음량은 바꾸지 않는다. 디데이·사진 틀은 사진 음원을 공유한다. iOS·웹은 상위 폴더의 원래 파일을 사용한다. 반복 재생되는 지우개와 필기음은 변경하지 않는다.

Android에서 짧은 음원이 첫 재생에만 무음인 [Expo 이슈 #42814](https://github.com/expo/expo/issues/42814)의 길이 보완 우회 방법이다. 관련 SDK 58 보고는 [#52724](https://github.com/expo/expo/issues/52724)에 있다. 이 대응은 Expo Go의 네이티브 라이브러리를 변경하지 않는다.

모두 CC0 1.0이며 원본 출처·저자·라이선스는 ../README.md와 ../provenance.json을 따른다. 생성본 입출력 해시는 provenance.json에 기록한다. `python frontend/scripts/prepare-android-placement-sounds.py`로 재생성한다. 상위 WAV를 교체하면 이 파일도 다시 생성한다.
