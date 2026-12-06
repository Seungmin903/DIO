import AVFoundation
import ExpoModulesCore

/// 배경음악(BGM)을 틀기 전에 다른 앱이 음악을 틀고 있는지 묻는다.
/// 애플은 게임 배경음 같은 '보조 소리'는 다른 앱의 주 소리(음악 앱 · 동영상)가 나오는 동안 끄라고 권한다.
/// secondaryAudioShouldBeSilencedHint 는 섞이지 않는 오디오 세션을 가진 다른 앱이 소리를 내고 있을 때 true 다(우리 ambient 소리는 세지 않는다).
public final class DioAudioSessionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DioAudioSession")
    Function("isOtherAudioPlaying") { () -> Bool in
      AVAudioSession.sharedInstance().secondaryAudioShouldBeSilencedHint
    }
  }
}
