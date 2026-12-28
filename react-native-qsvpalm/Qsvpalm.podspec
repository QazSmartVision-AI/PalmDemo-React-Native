require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "Qsvpalm"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://qazsmartvision.com"
  s.license      = { :type => "Proprietary", :text => "See the QazSmartVision.AI license terms." }
  s.authors      = package["author"]

  s.platforms    = { :ios => "16.0" }
  s.source       = { :path => "." }

  s.source_files = "ios/*.{h,m,mm,swift}"
  s.private_header_files = "ios/Qsvpalm.h"

  # The prebuilt Palm SDK ships inside this package.
  s.vendored_frameworks = "ios/Frameworks/QSVPalm.xcframework"
  s.pod_target_xcconfig = { "DEFINES_MODULE" => "YES" }

  install_modules_dependencies(s)
end
