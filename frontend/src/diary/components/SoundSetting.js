import { bgmVolumeAdjustable, useScreenReader } from '../../shared/backgroundMusic/bgmEnvironment';
import { BGM_VOLUMES, bgmSwitchOn } from '../../shared/backgroundMusic/bgmPolicy';
import { setBgmSettings, useBgmSettings } from '../../shared/backgroundMusic/bgmSettings';
import SettingDropdown from './SettingDropdown';
import SettingRow, { ON_OFF, SettingSection } from './SettingRow';

/**
 * 내 공간 소리 설정: 배경음악 켬 · 끔과 크기(작게 · 보통 · 크게). 기기에 저장되고 바꾸면 바로 들린다(shared/backgroundMusic).
 * 크기는 배경음악을 켰을 때만 보인다. iOS 사파리(웹)는 음량을 바꿀 수 없어 크기 줄을 두지 않는다.
 * 화면 읽기를 쓰는 기기는 직접 켜기 전까지 꺼져 있다(bgmSwitchOn).
 */
export default function SoundSetting({ compact = false }) {
  const bgm = useBgmSettings();
  const screenReader = useScreenReader();
  const on = bgmSwitchOn(bgm, screenReader);
  return (
    <SettingSection title="소리" compact={compact}>
      <SettingRow label="배경음악" options={ON_OFF} value={on ? 'on' : 'off'} onChange={value => setBgmSettings({ enabled: value === 'on' })} />
      {on && bgmVolumeAdjustable() ? (
        <SettingDropdown label="배경음악 크기" options={BGM_VOLUMES} value={bgm.volume} onChange={volume => setBgmSettings({ volume })} />
      ) : null}
    </SettingSection>
  );
}
