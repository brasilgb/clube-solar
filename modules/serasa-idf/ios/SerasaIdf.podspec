require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# O plugins/with-serasa-idf.js grava no ios/Podfile.properties.json se o SDK entra no build e de qual
# ambiente (os pacotes de homologação e produção têm binários com o mesmo nome: só um por build).
props_file = File.join(Pod::Config.instance.installation_root.to_s, 'Podfile.properties.json')
props = File.exist?(props_file) ? JSON.parse(File.read(props_file)) : {}
enabled = props['serasaIdf.enabled'] == 'true'
producao = props['serasaIdf.environment'] == 'producao'

Pod::Spec.new do |s|
  s.name           = 'SerasaIdf'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = package['license']
  s.author         = package['author']
  s.homepage       = package['homepage']
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  if enabled
    s.source_files = 'SerasaIdfModule.swift'
    if producao
      s.dependency 'SerasaExperianIDFSDK', '>= 2.1.0'
      s.dependency 'SerasaExperianFaceTec', '>= 10.0.39'
    else
      s.dependency 'SerasaExperianIDFSDKHomolog', '>= 2.1.0'
      s.dependency 'SerasaExperianFaceTecHomolog', '>= 10.0.39'
    end
    s.dependency 'SerasaExperianDocument', '>= 1.2.1'
  else
    s.source_files = 'SerasaIdfStubModule.swift'
  end

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
