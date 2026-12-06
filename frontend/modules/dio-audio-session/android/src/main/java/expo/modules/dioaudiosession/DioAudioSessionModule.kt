package expo.modules.dioaudiosession

import android.content.Context
import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * 배경음악(BGM)을 틀기 전에 다른 앱이 음악을 틀고 있는지 묻는다.
 * isMusicActive 는 우리 앱의 소리도 센다. 그래서 JS 는 우리 BGM 이 멈춰 있을 때(앱을 켤 때 · 앱으로 돌아올 때)만 묻는다.
 * BGM 은 오디오 포커스를 잡지 않으므로(expo-audio mixWithOthers) 다른 앱의 음악을 멈추지 않는다.
 */
class DioAudioSessionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DioAudioSession")
    Function("isOtherAudioPlaying") {
      val context = appContext.reactContext ?: return@Function false
      val audio = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return@Function false
      audio.isMusicActive
    }
  }
}
