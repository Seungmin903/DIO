Pod::Spec.new do |s|
  s.name = 'DioAudioSession'
  s.version = '1.0.0'
  s.summary = 'Other-app audio hint for DIO background music'
  s.description = 'Reports whether another app with a non-mixable audio session is playing, so DIO keeps its background music silent instead of playing over it.'
  s.license = 'MIT'
  s.author = 'DIO'
  s.homepage = 'https://lab.ssafy.com/s15-final/S15P31F106'
  s.source = { :git => 'https://lab.ssafy.com/s15-final/S15P31F106.git' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
