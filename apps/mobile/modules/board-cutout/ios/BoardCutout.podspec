Pod::Spec.new do |s|
  s.name = 'BoardCutout'
  s.version = '1.0.0'
  s.summary = 'Lifts a surfboard out of a photo'
  s.license = 'MIT'
  s.author = 'Glidr'
  s.homepage = 'https://glidr.surf'
  s.platforms = { :ios => '15.1' }
  s.swift_version = '5.9'
  s.source = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreImage', 'Vision'
  s.source_files = '*.swift'
end
